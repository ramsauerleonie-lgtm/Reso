-- Phase 8: Eltern und private Teilnehmer:innen.
-- Freigegeben (2026-12-13):
--  * Eltern sehen Lernfortschritt (Programme, abgeschlossene Module, Anzahl abgeschlossener
--    Lerneinheiten je Woche) – nie Uhrzeiten, Antworten, Punkte, Check-ins, Reflexionen, Nachrichten.
--  * Das Kind sieht in den Datenschutzeinstellungen, wer was sieht (Transparenz).
--  * Eltern-Materialien nur aus Programmen, die für ein verknüpftes Kind freigeschaltet sind.
--  * „Impuls für den Familienalltag“ als pflegbarer Inhalt (CMS ab Phase 9), ohne erfundene Texte.
--  * Private Teilnehmer:innen vorerst ohne Community/Nachrichten.

-- -----------------------------------------------------------------------------
-- Impulse für den Familienalltag (Redaktion, keine Personendaten)
-- -----------------------------------------------------------------------------
create table public.family_impulses (
  id uuid primary key default gen_random_uuid(),
  locale text not null check (locale in ('de', 'en')),
  title text not null check (char_length(title) between 1 and 120),
  body text not null check (char_length(body) between 1 and 2000),
  status text not null default 'draft' check (status in ('draft', 'published')),
  active_from date,
  active_until date,
  created_by uuid references public.profiles (id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  check (active_until is null or active_from is null or active_until >= active_from)
);
create index family_impulses_locale_idx on public.family_impulses (locale, status);
create trigger family_impulses_updated_at before update on public.family_impulses
  for each row execute function private.set_updated_at();

alter table public.family_impulses enable row level security;
revoke all on public.family_impulses from public, anon, authenticated;
grant select on public.family_impulses to authenticated;
grant all on public.family_impulses to service_role;

create policy "family impulses visible" on public.family_impulses for select to authenticated
  using (status = 'published' or (select private.has_permission('content.manage')));

-- -----------------------------------------------------------------------------
-- Inhaltszugriff: Eltern-Materialien für verknüpfte Kinder
-- -----------------------------------------------------------------------------

-- Eltern sehen Materialien (audience = 'parent') eines Moduls, das für mindestens ein
-- aktiv verknüpftes Kind verfügbar ist (gleiche Lizenz-/Freischaltprüfung wie beim Kind).
create function private.parent_can_view_module(p_module uuid, p_user uuid default auth.uid())
returns boolean language sql stable security definer set search_path = '' as $$
  select p_user is not null and private.has_role('parent', p_user) and private.account_active(p_user)
    and exists (
      select 1 from public.parent_student_links l
       where l.parent_id = p_user and l.status = 'active'
         and private.account_active(l.student_id)
         and private.is_demo_user(p_user) is not distinct from private.is_demo_user(l.student_id)
         and private.can_view_module(p_module, l.student_id))
$$;

create or replace function private.can_view_content(p_content uuid, p_user uuid default auth.uid())
returns boolean language sql stable security definer set search_path = '' as $$
  select p_user is not null and (
    private.has_permission('content.manage', null, p_user)
    or exists (
      select 1 from public.module_contents c
        join public.modules m on m.id = c.module_id
       where c.id = p_content and c.status = 'published'
         and (
           (private.can_view_module(c.module_id, p_user)
             and (c.audience = 'learner'
                  or (c.audience = 'teacher' and private.can_preview_program(m.program_id, p_user))))
           or (c.audience = 'parent' and private.parent_can_view_module(c.module_id, p_user)))))
$$;

-- Prüft die Eltern-Kind-Verknüpfung (inkl. Demo-Trennung und aktiver Konten).
create function private.assert_parent_of(p_child uuid)
returns void language plpgsql stable security definer set search_path = '' as $$
begin
  if auth.uid() is null or p_child is null
     or not private.is_parent_of(p_child)
     or not private.account_active(auth.uid())
     or not private.account_active(p_child)
     or private.is_demo_user() is distinct from private.is_demo_user(p_child) then
    raise exception 'not allowed' using errcode = '42501';
  end if;
end;
$$;

-- Übersetzter Titel mit Rückfall auf die Inhaltssprache bzw. irgendeine Sprache.
create function private.program_title(p_program uuid, p_locale text)
returns text language sql stable security definer set search_path = '' as $$
  select t.title from public.program_translations t
    join public.programs pr on pr.id = t.program_id
   where t.program_id = p_program
   order by (t.locale = p_locale) desc, (t.locale = pr.content_locale) desc, t.locale
   limit 1
$$;

create function private.module_title(p_module uuid, p_locale text)
returns text language sql stable security definer set search_path = '' as $$
  select t.title from public.module_translations t
    join public.modules m on m.id = t.module_id
    join public.programs pr on pr.id = m.program_id
   where t.module_id = p_module
   order by (t.locale = p_locale) desc, (t.locale = pr.content_locale) desc, t.locale
   limit 1
$$;

-- Programme eines Kindes (nur Zugang, Modulanzahl, abgeschlossene Module).
create function private.child_programs(p_child uuid, p_locale text)
returns jsonb language sql stable security definer set search_path = '' as $$
  select coalesce(jsonb_agg(jsonb_build_object(
           'program_id', pr.id,
           'slug', pr.slug,
           'scene', pr.scene,
           'title', private.program_title(pr.id, p_locale),
           'access_since', (private.program_access_start(pr.id, p_child) at time zone 'Europe/Vienna')::date,
           'modules_total', (select count(*) from public.modules m where m.program_id = pr.id and m.status = 'published'),
           'modules_completed', (select count(*) from public.modules m
                                  where m.program_id = pr.id and m.status = 'published'
                                    and private.module_completed(m.id, p_child)))
           order by pr.sort_order), '[]'::jsonb)
    from public.programs pr
   where pr.status = 'published' and private.program_access_start(pr.id, p_child) is not null
$$;

-- -----------------------------------------------------------------------------
-- Eltern-RPCs
-- -----------------------------------------------------------------------------

-- Verknüpfte Kinder mit Klasse, Schule und Programmen (keine persönlichen Inhalte).
create function public.my_children(p_locale text default 'de')
returns jsonb language plpgsql stable security definer set search_path = '' as $$
declare v_locale text := case when p_locale in ('de', 'en') then p_locale else 'de' end;
begin
  if auth.uid() is null or not private.has_role('parent') or not private.account_active() then
    return '[]'::jsonb;
  end if;
  return coalesce((
    select jsonb_agg(jsonb_build_object(
             'link_id', l.id,
             'child_id', p.id,
             'name', coalesce(p.display_name, p.username, ''),
             'linked_at', (l.created_at at time zone 'Europe/Vienna')::date,
             'classes', coalesce((
               select jsonb_agg(jsonb_build_object('name', c.name, 'school', s.name) order by c.name)
                 from public.class_memberships cm
                 join public.classes c on c.id = cm.class_id and c.archived_at is null
                 join public.schools s on s.id = c.school_id
                where cm.student_id = p.id and cm.status = 'active'), '[]'::jsonb),
             'programs', private.child_programs(p.id, v_locale))
             order by coalesce(p.display_name, p.username), l.created_at)
      from public.parent_student_links l
      join public.profiles p on p.id = l.student_id
     where l.parent_id = auth.uid() and l.status = 'active'
       and p.access_disabled_at is null
       and private.is_demo_user() is not distinct from p.is_demo), '[]'::jsonb);
end;
$$;

-- Freigegebener Lernfortschritt eines Kindes im Zeitraum (höchstens 52 Wochen).
-- Wochenwerte zählen erstmals abgeschlossene Lerneinheiten; keine Uhrzeiten, Antworten oder Punkte.
create function public.child_progress(
  p_child uuid, p_from date default null, p_to date default null, p_locale text default 'de'
) returns jsonb language plpgsql stable security definer set search_path = '' as $$
declare
  v_locale text := case when p_locale in ('de', 'en') then p_locale else 'de' end;
  v_today date := (now() at time zone 'Europe/Vienna')::date;
  v_to date;
  v_from date;
  v_week_from date;
begin
  perform private.assert_parent_of(p_child);
  v_to := least(coalesce(p_to, v_today), v_today);
  v_from := coalesce(p_from, v_to - 55);
  if v_from > v_to then raise exception 'invalid period' using errcode = '22023'; end if;
  v_from := greatest(v_from, v_to - 364);
  v_week_from := date_trunc('week', v_from)::date;

  return jsonb_build_object(
    'from', v_from,
    'to', v_to,
    'programs', private.child_programs(p_child, v_locale),
    'completed_modules', coalesce((
      select jsonb_agg(jsonb_build_object(
               'program_id', x.program_id, 'program_title', private.program_title(x.program_id, v_locale),
               'position', x.position, 'title', private.module_title(x.module_id, v_locale),
               'is_placeholder', x.is_placeholder, 'completed_on', x.completed_on)
               order by x.completed_on desc, x.position)
        from (
          select m.id as module_id, m.program_id, m.position, m.is_placeholder,
                 (select (max(up.completed_at) at time zone 'Europe/Vienna')::date
                    from public.user_progress up
                    join public.module_contents c on c.id = up.content_id
                   where c.module_id = m.id and up.user_id = p_child and up.status = 'completed'
                     and c.status = 'published' and c.audience = 'learner' and c.is_required) as completed_on
            from public.modules m
            join public.programs pr on pr.id = m.program_id and pr.status = 'published'
           where m.status = 'published' and private.module_completed(m.id, p_child)
             and private.program_access_start(pr.id, p_child) is not null) x
       where x.completed_on between v_from and v_to), '[]'::jsonb),
    'weeks', (
      select jsonb_agg(jsonb_build_object('week_start', w.week_start, 'completed', coalesce(e.n, 0))
                       order by w.week_start)
        from (select generate_series(v_week_from, v_to, interval '7 days')::date as week_start) w
        left join (
          select date_trunc('week', (first_done at time zone 'Europe/Vienna'))::date as week_start, count(*) as n
            from (
              select min(le.occurred_at) as first_done
                from public.learning_events le
                join public.module_contents c on c.id = le.content_id and c.audience = 'learner'
               where le.user_id = p_child and le.kind = 'completed'
               group by le.content_id) f
           group by 1) e on e.week_start = w.week_start)
  );
end;
$$;

-- Eltern-Materialien aus Programmen, die für das Kind freigeschaltet sind.
create function public.parent_materials(p_child uuid, p_locale text default 'de')
returns table (
  content_id uuid, program_id uuid, program_title text, module_position integer, module_title text,
  module_is_placeholder boolean, kind text, title text, has_media boolean
)
language plpgsql stable security definer set search_path = '' as $$
declare v_locale text := case when p_locale in ('de', 'en') then p_locale else 'de' end;
begin
  perform private.assert_parent_of(p_child);
  return query
    select c.id, pr.id, private.program_title(pr.id, v_locale), m.position, private.module_title(m.id, v_locale),
           m.is_placeholder, c.kind,
           (select t.title from public.content_translations t where t.content_id = c.id
             order by (t.locale = v_locale) desc, (t.locale = pr.content_locale) desc, t.locale limit 1),
           c.media_asset_id is not null
      from public.module_contents c
      join public.modules m on m.id = c.module_id and m.status = 'published'
      join public.programs pr on pr.id = m.program_id and pr.status = 'published'
     where c.audience = 'parent' and c.status = 'published'
       and private.can_view_module(m.id, p_child)
     order by pr.sort_order, m.position, c.position;
end;
$$;

-- Aktueller Impuls (wöchentlich wechselnd unter den gültigen, veröffentlichten Impulsen).
create function public.current_family_impulse(p_locale text default 'de')
returns table (id uuid, title text, body text)
language sql stable security definer set search_path = '' as $$
  with today as (select (now() at time zone 'Europe/Vienna')::date as d),
  eligible as (
    select i.id, i.title, i.body, row_number() over (order by i.created_at, i.id) - 1 as rn, count(*) over () as n
      from public.family_impulses i, today
     where i.status = 'published' and i.locale = case when p_locale in ('de', 'en') then p_locale else 'de' end
       and (i.active_from is null or i.active_from <= today.d)
       and (i.active_until is null or i.active_until >= today.d)
  )
  select e.id, e.title, e.body from eligible e, today
   where auth.uid() is not null
     and e.rn = ((today.d - date '2024-01-01') / 7) % e.n
$$;

-- -----------------------------------------------------------------------------
-- Transparenz für Kinder: Wer sieht was?
-- -----------------------------------------------------------------------------
create function public.my_parent_viewers()
returns table (link_id uuid, name text, linked_on date)
language sql stable security definer set search_path = '' as $$
  select l.id, coalesce(p.display_name, p.username, ''), (l.created_at at time zone 'Europe/Vienna')::date
    from public.parent_student_links l
    join public.profiles p on p.id = l.parent_id
   where l.student_id = auth.uid() and l.status = 'active'
   order by l.created_at
$$;

-- -----------------------------------------------------------------------------
-- Redaktion: Impulse pflegen (CMS-Oberfläche folgt in Phase 9)
-- -----------------------------------------------------------------------------
create function public.save_family_impulse(
  p_id uuid, p_locale text, p_title text, p_body text, p_status text,
  p_active_from date default null, p_active_until date default null
) returns uuid language plpgsql volatile security definer set search_path = '' as $$
declare v_id uuid;
begin
  if auth.uid() is null or not private.has_permission('content.manage') then
    raise exception 'not allowed' using errcode = '42501';
  end if;
  if p_locale not in ('de', 'en') or p_status not in ('draft', 'published')
     or char_length(btrim(coalesce(p_title, ''))) not between 1 and 120
     or char_length(btrim(coalesce(p_body, ''))) not between 1 and 2000 then
    raise exception 'invalid input' using errcode = '22023';
  end if;
  if p_id is null then
    insert into public.family_impulses (locale, title, body, status, active_from, active_until, created_by)
    values (p_locale, btrim(p_title), btrim(p_body), p_status, p_active_from, p_active_until, auth.uid())
    returning id into v_id;
  else
    update public.family_impulses
       set locale = p_locale, title = btrim(p_title), body = btrim(p_body), status = p_status,
           active_from = p_active_from, active_until = p_active_until
     where id = p_id
    returning id into v_id;
    if v_id is null then raise exception 'not found' using errcode = '42501'; end if;
  end if;
  perform private.audit('family_impulse.saved', 'family_impulses', v_id, null, jsonb_build_object('status', p_status));
  return v_id;
end;
$$;

create function public.delete_family_impulse(p_id uuid)
returns void language plpgsql volatile security definer set search_path = '' as $$
begin
  if auth.uid() is null or not private.has_permission('content.manage') then
    raise exception 'not allowed' using errcode = '42501';
  end if;
  delete from public.family_impulses where id = p_id;
  if not found then raise exception 'not found' using errcode = '42501'; end if;
  perform private.audit('family_impulse.deleted', 'family_impulses', p_id);
end;
$$;

-- -----------------------------------------------------------------------------
-- Rechte (private.can_view_content behält seine Rechte: es wird in Policies genutzt)
-- -----------------------------------------------------------------------------
do $$
declare r record;
begin
  for r in
    select p.oid::regprocedure as sig from pg_proc p join pg_namespace n on n.oid = p.pronamespace
     where n.nspname = 'private' and p.proname in (
       'parent_can_view_module', 'assert_parent_of', 'program_title', 'module_title',
       'child_programs')
  loop
    execute format('revoke all on function %s from public, anon, authenticated', r.sig);
  end loop;
  for r in
    select p.oid::regprocedure as sig from pg_proc p join pg_namespace n on n.oid = p.pronamespace
     where n.nspname = 'public' and p.proname in (
       'my_children', 'child_progress', 'parent_materials', 'current_family_impulse', 'my_parent_viewers',
       'save_family_impulse', 'delete_family_impulse')
  loop
    execute format('revoke all on function %s from public, anon', r.sig);
    execute format('grant execute on function %s to authenticated, service_role', r.sig);
  end loop;
end;
$$;
