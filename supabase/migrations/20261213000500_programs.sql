-- =============================================================================
-- Phase 5 – Programme, Module, Inhalte, Medien, Übungen, Lernfortschritt
--
-- Grundsätze
-- * Programme sind Inhalte; Produkte (Phase 4) sind das, was lizenziert wird.
--   Jedes Programm gehört zu genau einem Produkt.
-- * Inhalte werden nur per Migration bzw. ab Phase 9 über das CMS (geprüfte
--   Funktionen) geändert. Angemeldete Konten haben keine Schreibrechte.
-- * Medien liegen im privaten Bucket `program-media`. Pfade sind nicht lesbar;
--   der Server holt sie über `content_media` (Rechteprüfung) und erzeugt kurz
--   gültige signierte URLs.
-- * Übungsantworten, Notizen und Merklisten sehen nur die Eigentümer:innen.
--   Lehrkräfte erhalten ausschließlich Lernaktivität (abgeschlossene Inhalte,
--   Datum der letzten Aktivität) – nie Antworten.
-- * Keine erfundenen Inhalte: Modultitel ohne offizielle Vorlage sind als
--   Platzhalter gekennzeichnet; Module bleiben Entwürfe, bis das CMS sie
--   veröffentlicht.
-- =============================================================================

-- -----------------------------------------------------------------------------
-- Ergänzung Phase 4: erster Freischaltzeitpunkt (Basis für die monatliche
-- Modulfreischaltung). Wird beim erneuten Einschalten nicht zurückgesetzt.
-- -----------------------------------------------------------------------------
alter table public.license_class_assignments
  add column first_enabled_at timestamptz not null default now();
update public.license_class_assignments set first_enabled_at = enabled_at;

-- -----------------------------------------------------------------------------
-- Programme
-- -----------------------------------------------------------------------------
create table public.programs (
  id uuid primary key default gen_random_uuid(),
  product_id uuid not null unique references public.products (id) on delete restrict,
  slug text not null unique check (slug ~ '^[a-z0-9]+(-[a-z0-9]+)*$' and char_length(slug) <= 60),
  scene text not null check (scene in ('mountains', 'london', 'beach', 'teal')),
  audience text not null check (audience in ('school', 'youth', 'adults', 'all')),
  -- Sprache der Inhalte (School of Joy – English ist englischsprachig).
  content_locale text not null default 'de' check (content_locale in ('de', 'en')),
  -- monthly: Modul n ab Start + (n-1) Monate · all: alle sofort · manual: nur per Freischaltung
  unlock_mode text not null default 'monthly' check (unlock_mode in ('monthly', 'all', 'manual')),
  status text not null default 'draft' check (status in ('draft', 'published', 'archived')),
  sort_order integer not null default 0,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create trigger programs_updated_at before update on public.programs
  for each row execute function private.set_updated_at();

create table public.program_translations (
  program_id uuid not null references public.programs (id) on delete cascade,
  locale text not null check (locale in ('de', 'en')),
  title text not null check (char_length(title) between 1 and 120),
  description text check (char_length(description) <= 4000),
  audience_label text check (char_length(audience_label) <= 80),
  primary key (program_id, locale)
);

-- -----------------------------------------------------------------------------
-- Module
-- -----------------------------------------------------------------------------
create table public.modules (
  id uuid primary key default gen_random_uuid(),
  program_id uuid not null references public.programs (id) on delete cascade,
  position integer not null check (position between 1 and 100),
  status text not null default 'draft' check (status in ('draft', 'published')),
  -- Abweichende Freischaltung in Tagen ab Programmstart (null = Programmregel).
  unlock_after_days integer check (unlock_after_days between 0 and 3650),
  -- Titel ohne offizielle Vorlage: Oberfläche zeigt „Titel folgt“.
  is_placeholder boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (program_id, position)
);
create trigger modules_updated_at before update on public.modules
  for each row execute function private.set_updated_at();

create table public.module_translations (
  module_id uuid not null references public.modules (id) on delete cascade,
  locale text not null check (locale in ('de', 'en')),
  title text not null check (char_length(title) between 1 and 120),
  description text check (char_length(description) <= 2000),
  intro text check (char_length(intro) <= 8000),
  learning_goals text[] not null default '{}' check (cardinality(learning_goals) <= 12),
  reflection_questions text[] not null default '{}' check (cardinality(reflection_questions) <= 12),
  primary key (module_id, locale)
);

-- -----------------------------------------------------------------------------
-- Medien (Metadaten; Dateien im privaten Bucket „program-media“)
-- -----------------------------------------------------------------------------
create table public.media_assets (
  id uuid primary key default gen_random_uuid(),
  kind text not null check (kind in ('video', 'audio', 'pdf', 'image', 'captions')),
  storage_path text not null unique check (storage_path ~ '^[A-Za-z0-9/_.-]{3,255}$' and storage_path !~ '\.\.'),
  mime_type text not null check (mime_type ~ '^[a-z]+/[a-z0-9.+-]+$'),
  size_bytes bigint check (size_bytes between 0 and 5368709120),
  duration_seconds integer check (duration_seconds between 0 and 86400),
  locale text check (locale in ('de', 'en')),
  created_by uuid references public.profiles (id) on delete set null,
  created_at timestamptz not null default now()
);

insert into storage.buckets (id, name, public)
values ('program-media', 'program-media', false)
on conflict (id) do nothing;

-- -----------------------------------------------------------------------------
-- Modulinhalte
-- -----------------------------------------------------------------------------
create table public.module_contents (
  id uuid primary key default gen_random_uuid(),
  module_id uuid not null references public.modules (id) on delete cascade,
  position integer not null check (position between 1 and 200),
  kind text not null check (kind in ('text', 'video', 'audio', 'workbook', 'pdf', 'exercise', 'group_task', 'closing')),
  -- learner: Schüler:innen/Teilnehmende · teacher: Materialien für Lehrkräfte · parent: für Eltern (Phase 8)
  audience text not null default 'learner' check (audience in ('learner', 'teacher', 'parent')),
  media_asset_id uuid references public.media_assets (id) on delete set null,
  captions_asset_id uuid references public.media_assets (id) on delete set null,
  duration_seconds integer check (duration_seconds between 0 and 86400),
  -- zählt für „Modul abgeschlossen“ (nur bei audience = learner)
  is_required boolean not null default true,
  status text not null default 'draft' check (status in ('draft', 'published')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (module_id, position)
);
create index module_contents_module_idx on public.module_contents (module_id);
create trigger module_contents_updated_at before update on public.module_contents
  for each row execute function private.set_updated_at();

create table public.content_translations (
  content_id uuid not null references public.module_contents (id) on delete cascade,
  locale text not null check (locale in ('de', 'en')),
  title text not null check (char_length(title) between 1 and 160),
  -- Klartext mit Absätzen (kein HTML)
  body text check (char_length(body) <= 20000),
  learning_goals text[] not null default '{}' check (cardinality(learning_goals) <= 12),
  primary key (content_id, locale)
);

-- -----------------------------------------------------------------------------
-- Übungen (Workbook-Seiten und Übungssets bestehen aus Übungen)
-- -----------------------------------------------------------------------------
create table public.exercises (
  id uuid primary key default gen_random_uuid(),
  content_id uuid not null references public.module_contents (id) on delete cascade,
  position integer not null check (position between 1 and 200),
  type text not null check (type in
    ('single_choice', 'multiple_choice', 'free_text', 'scale', 'checklist', 'matching', 'reflection')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (content_id, position)
);
create trigger exercises_updated_at before update on public.exercises
  for each row execute function private.set_updated_at();

-- Sprachabhängige Definition (Frage, Optionen …), Struktur wird in der App per Zod geprüft.
create table public.exercise_translations (
  exercise_id uuid not null references public.exercises (id) on delete cascade,
  locale text not null check (locale in ('de', 'en')),
  definition jsonb not null check (jsonb_typeof(definition) = 'object' and pg_column_size(definition) <= 20000),
  primary key (exercise_id, locale)
);

-- Antworten: ausschließlich für die Eigentümer:in.
create table public.exercise_responses (
  user_id uuid not null references public.profiles (id) on delete cascade,
  exercise_id uuid not null references public.exercises (id) on delete cascade,
  answer jsonb not null check (jsonb_typeof(answer) = 'object' and pg_column_size(answer) <= 8000),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  primary key (user_id, exercise_id)
);
create trigger exercise_responses_updated_at before update on public.exercise_responses
  for each row execute function private.set_updated_at();

-- -----------------------------------------------------------------------------
-- Freischaltungen (abweichend von der Programmregel, durch Administration)
-- -----------------------------------------------------------------------------
create table public.module_unlocks (
  id uuid primary key default gen_random_uuid(),
  module_id uuid not null references public.modules (id) on delete cascade,
  class_id uuid references public.classes (id) on delete cascade,
  user_id uuid references public.profiles (id) on delete cascade,
  available_from timestamptz not null,
  created_by uuid references public.profiles (id) on delete set null,
  created_at timestamptz not null default now(),
  check (num_nonnulls(class_id, user_id) = 1)
);
create unique index module_unlocks_class_uidx on public.module_unlocks (module_id, class_id) where class_id is not null;
create unique index module_unlocks_user_uidx on public.module_unlocks (module_id, user_id) where user_id is not null;

-- -----------------------------------------------------------------------------
-- Lernfortschritt, Lernaktivität, Notizen, Merkliste
-- -----------------------------------------------------------------------------
create table public.user_progress (
  user_id uuid not null references public.profiles (id) on delete cascade,
  content_id uuid not null references public.module_contents (id) on delete cascade,
  status text not null check (status in ('started', 'completed')),
  position_seconds integer not null default 0 check (position_seconds between 0 and 86400),
  started_at timestamptz not null default now(),
  completed_at timestamptz,
  updated_at timestamptz not null default now(),
  primary key (user_id, content_id),
  check ((status = 'completed') = (completed_at is not null))
);
create index user_progress_content_idx on public.user_progress (content_id);

-- Verlauf für Wochenübersicht/Serie (nur Lernaktivität, keine Inhalte).
create table public.learning_events (
  id bigint generated always as identity primary key,
  user_id uuid not null references public.profiles (id) on delete cascade,
  content_id uuid not null references public.module_contents (id) on delete cascade,
  kind text not null check (kind in ('started', 'completed')),
  occurred_at timestamptz not null default now()
);
create index learning_events_user_idx on public.learning_events (user_id, occurred_at desc);

create table public.module_notes (
  user_id uuid not null references public.profiles (id) on delete cascade,
  module_id uuid not null references public.modules (id) on delete cascade,
  body text not null check (char_length(body) <= 5000),
  updated_at timestamptz not null default now(),
  primary key (user_id, module_id)
);
create trigger module_notes_updated_at before update on public.module_notes
  for each row execute function private.set_updated_at();

create table public.bookmarks (
  user_id uuid not null references public.profiles (id) on delete cascade,
  target_type text not null check (target_type in ('program', 'module', 'content')),
  target_id uuid not null,
  created_at timestamptz not null default now(),
  primary key (user_id, target_type, target_id)
);

-- Wochenziel für „Wochenbalance“ (Anzahl abgeschlossener Lerneinheiten).
insert into public.app_settings (key, value, is_public)
values ('learning.weekly_goal', '5'::jsonb, true)
on conflict (key) do nothing;

-- -----------------------------------------------------------------------------
-- Zugriffslogik
-- -----------------------------------------------------------------------------

-- Beginn des Lernzugangs (früheste gültige Freischaltung) oder null.
create function private.program_access_start(p_program uuid, p_user uuid default auth.uid())
returns timestamptz language sql stable security definer set search_path = '' as $$
  select case
    when p_user is null
      or exists (select 1 from public.profiles p where p.id = p_user and p.access_disabled_at is not null)
      then null
    else least(
      (select min(l.starts_at)
         from public.licenses l
         join public.programs pr on pr.product_id = l.product_id
        where pr.id = p_program and l.user_id = p_user and private.license_state(l) = 'active'),
      (select min(a.first_enabled_at)
         from public.class_memberships cm
         join public.classes c on c.id = cm.class_id and c.archived_at is null
         join public.license_class_assignments a on a.class_id = cm.class_id and a.disabled_at is null
         join public.licenses l on l.id = a.license_id
         join public.programs pr on pr.product_id = l.product_id
        where pr.id = p_program and cm.student_id = p_user and cm.status = 'active'
          and private.license_state(l) = 'active'))
  end
$$;

-- Lehrkräfte-/Redaktionsvorschau: alle Module ohne Zeitplan.
create function private.can_preview_program(p_program uuid, p_user uuid default auth.uid())
returns boolean language sql stable security definer set search_path = '' as $$
  select p_user is not null and (
    private.has_permission('content.manage', null, p_user)
    or (private.has_role('teacher', p_user) and exists (
      select 1
        from public.programs pr
        join public.licenses l on l.product_id = pr.product_id
       where pr.id = p_program and private.license_state(l) = 'active'
         and (
           l.user_id = p_user
           or (l.school_id is not null and private.is_school_teacher(l.school_id, p_user))
           or exists (
             select 1 from public.license_class_assignments a
               join public.classes c on c.id = a.class_id and c.archived_at is null
              where a.license_id = l.id and a.disabled_at is null
                and private.is_class_teacher(a.class_id, p_user))))))
$$;

-- Ab wann ist ein Modul für die Person als Lernende:r verfügbar? (null = nie/gesperrt)
create function private.module_available_from(p_module uuid, p_user uuid default auth.uid())
returns timestamptz language plpgsql stable security definer set search_path = '' as $$
declare
  v_module public.modules;
  v_program public.programs;
  v_start timestamptz;
  v_rule timestamptz;
begin
  select * into v_module from public.modules where id = p_module;
  if not found or v_module.status <> 'published' then return null; end if;
  select * into v_program from public.programs where id = v_module.program_id;
  if v_program.status <> 'published' then return null; end if;
  v_start := private.program_access_start(v_program.id, p_user);
  if v_start is null then return null; end if;

  v_rule := case v_program.unlock_mode
    when 'all' then v_start
    when 'monthly' then v_start + coalesce(make_interval(days => v_module.unlock_after_days),
                                           make_interval(months => v_module.position - 1))
    else null
  end;

  return least(
    v_rule,
    -- individuelle Freischaltung für die Person oder eine ihrer aktiven Klassen
    (select min(u.available_from) from public.module_unlocks u
      where u.module_id = p_module
        and (u.user_id = p_user or u.class_id in (
              select cm.class_id from public.class_memberships cm
               where cm.student_id = p_user and cm.status = 'active'))),
    -- bereits begonnene Module bleiben erreichbar, solange der Zugang gilt
    (select min(up.started_at) from public.user_progress up
       join public.module_contents mc on mc.id = up.content_id
      where mc.module_id = p_module and up.user_id = p_user));
end;
$$;

create function private.module_is_available(p_module uuid, p_user uuid default auth.uid())
returns boolean language sql stable security definer set search_path = '' as $$
  select coalesce(private.module_available_from(p_module, p_user) <= now(), false)
$$;

-- Darf die Person das Modul (Inhalte) sehen?
create function private.can_view_module(p_module uuid, p_user uuid default auth.uid())
returns boolean language sql stable security definer set search_path = '' as $$
  select p_user is not null and (
    private.has_permission('content.manage', null, p_user)
    or exists (
      select 1 from public.modules m
        join public.programs pr on pr.id = m.program_id
       where m.id = p_module and m.status = 'published' and pr.status = 'published'
         and (private.can_preview_program(pr.id, p_user) or private.module_is_available(m.id, p_user))))
$$;

create function private.can_view_content(p_content uuid, p_user uuid default auth.uid())
returns boolean language sql stable security definer set search_path = '' as $$
  select p_user is not null and (
    private.has_permission('content.manage', null, p_user)
    or exists (
      select 1 from public.module_contents c
        join public.modules m on m.id = c.module_id
       where c.id = p_content and c.status = 'published'
         and private.can_view_module(c.module_id, p_user)
         and (c.audience = 'learner'
              or (c.audience = 'teacher' and private.can_preview_program(m.program_id, p_user)))))
$$;

-- Darf die Person als Lernende:r Fortschritt speichern?
create function private.can_learn_content(p_content uuid, p_user uuid default auth.uid())
returns boolean language sql stable security definer set search_path = '' as $$
  select exists (
    select 1 from public.module_contents c
     where c.id = p_content and c.status = 'published' and c.audience = 'learner'
       and private.module_is_available(c.module_id, p_user))
$$;

create function private.module_completed(p_module uuid, p_user uuid)
returns boolean language sql stable security definer set search_path = '' as $$
  select exists (
      select 1 from public.module_contents c
       where c.module_id = p_module and c.status = 'published' and c.audience = 'learner' and c.is_required)
    and not exists (
      select 1 from public.module_contents c
       where c.module_id = p_module and c.status = 'published' and c.audience = 'learner' and c.is_required
         and not exists (
           select 1 from public.user_progress up
            where up.content_id = c.id and up.user_id = p_user and up.status = 'completed'))
$$;

-- -----------------------------------------------------------------------------
-- Lesende RPCs
-- -----------------------------------------------------------------------------

-- Modulliste eines Programms mit Status für die angemeldete Person.
create function public.program_modules(p_program uuid)
returns table (
  module_id uuid, "position" integer, is_placeholder boolean, available_from timestamptz,
  state text, has_video boolean, has_audio boolean, has_workbook boolean,
  required_total integer, required_done integer
)
language sql stable security definer set search_path = '' as $$
  with prog as (
    select pr.id, private.can_preview_program(pr.id) as preview
      from public.programs pr
     where pr.id = p_program and auth.uid() is not null
       and (pr.status = 'published' or private.has_permission('content.manage'))
  ), mods as (
    select m.*, private.module_available_from(m.id) as avail, prog.preview
      from public.modules m join prog on prog.id = m.program_id
     where m.status = 'published' or private.has_permission('content.manage')
  ), stats as (
    select mods.id,
           bool_or(c.kind = 'video') as has_video,
           bool_or(c.kind = 'audio') as has_audio,
           bool_or(c.kind = 'workbook') as has_workbook,
           count(*) filter (where c.is_required)::integer as req_total,
           count(*) filter (where c.is_required and up.status = 'completed')::integer as req_done,
           count(up.content_id)::integer as touched
      from mods
      left join public.module_contents c
        on c.module_id = mods.id and c.status = 'published' and c.audience = 'learner'
      left join public.user_progress up on up.content_id = c.id and up.user_id = auth.uid()
     group by mods.id
  )
  select mods.id, mods.position, mods.is_placeholder, mods.avail,
         case
           when not (mods.preview or coalesce(mods.avail <= now(), false)) then 'locked'
           when s.req_total > 0 and s.req_done = s.req_total then 'completed'
           when s.touched > 0 then 'started'
           else 'available'
         end,
         coalesce(s.has_video, false), coalesce(s.has_audio, false), coalesce(s.has_workbook, false),
         coalesce(s.req_total, 0), coalesce(s.req_done, 0)
    from mods left join stats s on s.id = mods.id
   order by mods.position
$$;

-- Programme, die die Person als Lernende:r nutzen kann (mit Herkunft und Fortschritt).
create function public.my_programs()
returns table (
  program_id uuid, access_since timestamptz, class_name text,
  modules_total integer, modules_completed integer
)
language sql stable security definer set search_path = '' as $$
  select pr.id,
         private.program_access_start(pr.id),
         (select c.name from public.class_memberships cm
            join public.classes c on c.id = cm.class_id and c.archived_at is null
            join public.license_class_assignments a on a.class_id = c.id and a.disabled_at is null
            join public.licenses l on l.id = a.license_id and l.product_id = pr.product_id
           where cm.student_id = auth.uid() and cm.status = 'active' and private.license_state(l) = 'active'
           order by c.name limit 1),
         (select count(*)::integer from public.modules m where m.program_id = pr.id and m.status = 'published'),
         (select count(*)::integer from public.modules m
           where m.program_id = pr.id and m.status = 'published' and private.module_completed(m.id, auth.uid()))
    from public.programs pr
   where pr.status = 'published' and auth.uid() is not null
     and private.program_access_start(pr.id) is not null
   order by pr.sort_order
$$;

-- Speicherpfad eines Mediums nach Rechteprüfung (für signierte URLs auf dem Server).
create function public.content_media(p_content uuid, p_variant text default 'media')
returns table (storage_path text, mime_type text)
language sql stable security definer set search_path = '' as $$
  select a.storage_path, a.mime_type
    from public.module_contents c
    join public.media_assets a
      on a.id = case p_variant when 'captions' then c.captions_asset_id else c.media_asset_id end
   where c.id = p_content and p_variant in ('media', 'captions')
     and private.can_view_content(c.id)
$$;

-- -----------------------------------------------------------------------------
-- Schreibende RPCs (Lernende)
-- -----------------------------------------------------------------------------
create function public.record_progress(p_content uuid, p_position_seconds integer default 0, p_completed boolean default false)
returns jsonb language plpgsql volatile security definer set search_path = '' as $$
declare
  v_old public.user_progress;
  v_pos integer := least(greatest(coalesce(p_position_seconds, 0), 0), 86400);
begin
  if auth.uid() is null or not private.can_learn_content(p_content) then
    raise exception 'not allowed' using errcode = '42501';
  end if;
  select * into v_old from public.user_progress where user_id = auth.uid() and content_id = p_content for update;

  if not found then
    insert into public.user_progress (user_id, content_id, status, position_seconds, completed_at)
    values (auth.uid(), p_content, case when p_completed then 'completed' else 'started' end, v_pos,
            case when p_completed then now() end);
    insert into public.learning_events (user_id, content_id, kind) values (auth.uid(), p_content, 'started');
    if p_completed then
      insert into public.learning_events (user_id, content_id, kind) values (auth.uid(), p_content, 'completed');
    end if;
  else
    update public.user_progress
       set position_seconds = v_pos,
           status = case when p_completed or v_old.status = 'completed' then 'completed' else 'started' end,
           completed_at = case when p_completed or v_old.status = 'completed' then coalesce(v_old.completed_at, now()) end,
           updated_at = now()
     where user_id = auth.uid() and content_id = p_content;
    if p_completed and v_old.status <> 'completed' then
      insert into public.learning_events (user_id, content_id, kind) values (auth.uid(), p_content, 'completed');
    end if;
  end if;

  return jsonb_build_object('status', case when p_completed or v_old.status = 'completed' then 'completed' else 'started' end);
end;
$$;

-- Abschluss zurücknehmen (z. B. versehentlich markiert); Verlauf bleibt.
create function public.reset_progress(p_content uuid)
returns void language sql volatile security definer set search_path = '' as $$
  update public.user_progress set status = 'started', completed_at = null, updated_at = now()
   where user_id = auth.uid() and content_id = p_content
$$;

create function public.save_exercise_response(p_exercise uuid, p_answer jsonb)
returns timestamptz language plpgsql volatile security definer set search_path = '' as $$
declare v_content uuid; v_at timestamptz;
begin
  select content_id into v_content from public.exercises where id = p_exercise;
  if auth.uid() is null or v_content is null or not private.can_view_content(v_content) then
    raise exception 'not allowed' using errcode = '42501';
  end if;
  if p_answer is null or jsonb_typeof(p_answer) <> 'object' or pg_column_size(p_answer) > 8000 then
    raise exception 'invalid answer' using errcode = '22023';
  end if;
  insert into public.exercise_responses (user_id, exercise_id, answer)
  values (auth.uid(), p_exercise, p_answer)
  on conflict (user_id, exercise_id) do update set answer = excluded.answer
  returning updated_at into v_at;
  return v_at;
end;
$$;

-- Lernstatistik nur aus Lernaktivität (keine Stimmungswerte).
create function public.my_learning_stats(p_tz text default 'Europe/Berlin')
returns jsonb language plpgsql stable security definer set search_path = '' as $$
declare
  v_user uuid := auth.uid();
  v_tz text;
  v_today date;
  v_week_start date;
  v_goal integer;
  v_week integer;
  v_prev integer;
  v_streak integer := 0;
  v_day date;
  v_days jsonb;
  v_week_days jsonb;
begin
  if v_user is null then raise exception 'not allowed' using errcode = '42501'; end if;
  v_tz := case when exists (select 1 from pg_catalog.pg_timezone_names where name = p_tz) then p_tz else 'Europe/Berlin' end;
  v_today := (now() at time zone v_tz)::date;
  v_week_start := date_trunc('week', v_today)::date;
  select coalesce((value #>> '{}')::integer, 5) into v_goal from public.app_settings where key = 'learning.weekly_goal';
  v_goal := greatest(coalesce(v_goal, 5), 1);

  select count(*) filter (where (e.occurred_at at time zone v_tz)::date >= v_week_start),
         count(*) filter (where (e.occurred_at at time zone v_tz)::date >= v_week_start - 7
                            and (e.occurred_at at time zone v_tz)::date < v_week_start)
    into v_week, v_prev
    from public.learning_events e
   where e.user_id = v_user and e.kind = 'completed' and e.occurred_at >= now() - interval '15 days';

  -- Serie: aufeinanderfolgende Tage mit Lernaktivität bis heute (oder gestern)
  v_day := v_today;
  if not exists (select 1 from public.learning_events e where e.user_id = v_user
                  and (e.occurred_at at time zone v_tz)::date = v_day) then
    v_day := v_day - 1;
  end if;
  while v_streak < 366 and exists (select 1 from public.learning_events e where e.user_id = v_user
                and (e.occurred_at at time zone v_tz)::date = v_day) loop
    v_streak := v_streak + 1;
    v_day := v_day - 1;
  end loop;

  select jsonb_agg(jsonb_build_object('date', d::date, 'completed', coalesce(x.n, 0)) order by d)
    into v_days
    from generate_series((v_today - 6)::timestamp, v_today::timestamp, interval '1 day') d
    left join (
      select (e.occurred_at at time zone v_tz)::date as day, count(*) as n
        from public.learning_events e
       where e.user_id = v_user and e.kind = 'completed' and e.occurred_at >= now() - interval '8 days'
       group by 1) x on x.day = d::date;

  select jsonb_agg(exists (select 1 from public.learning_events e where e.user_id = v_user
                     and (e.occurred_at at time zone v_tz)::date = d::date) order by d)
    into v_week_days
    from generate_series(v_week_start::timestamp, (v_week_start + 6)::timestamp, interval '1 day') d;

  return jsonb_build_object(
    'goal', v_goal,
    'week_completed', v_week,
    'prev_week_completed', v_prev,
    'week_percent', least(100, round(v_week * 100.0 / v_goal)),
    'prev_week_percent', least(100, round(v_prev * 100.0 / v_goal)),
    'streak_days', v_streak,
    'week_days', v_week_days,
    'last_7_days', v_days,
    'contents_completed', (select count(*) from public.user_progress p where p.user_id = v_user and p.status = 'completed'),
    'exercises_completed', (select count(*) from public.user_progress p
                              join public.module_contents c on c.id = p.content_id
                             where p.user_id = v_user and p.status = 'completed' and c.kind in ('exercise', 'workbook')),
    'modules_completed', (select count(*) from public.modules m
                           where m.status = 'published' and private.module_completed(m.id, v_user)
                             and exists (select 1 from public.module_contents c join public.user_progress p
                                           on p.content_id = c.id and p.user_id = v_user
                                          where c.module_id = m.id)));
end;
$$;

-- -----------------------------------------------------------------------------
-- Lehrkräfte: Lernaktivität der Klasse (ohne Antworten, Notizen oder Stimmungen)
-- -----------------------------------------------------------------------------
create function public.class_learning_overview(p_class uuid)
returns table (student_id uuid, program_id uuid, modules_total integer, modules_completed integer, last_activity_on date)
language plpgsql stable security definer set search_path = '' as $$
begin
  if auth.uid() is null or not private.can_manage_class(p_class) then
    raise exception 'not allowed' using errcode = '42501';
  end if;
  return query
  with progs as (
    select distinct pr.id
      from public.license_class_assignments a
      join public.licenses l on l.id = a.license_id
      join public.programs pr on pr.product_id = l.product_id and pr.status = 'published'
     where a.class_id = p_class and a.disabled_at is null
  ), students as (
    select cm.student_id from public.class_memberships cm where cm.class_id = p_class and cm.status = 'active'
  )
  select s.student_id, p.id,
         (select count(*)::integer from public.modules m where m.program_id = p.id and m.status = 'published'),
         (select count(*)::integer from public.modules m
           where m.program_id = p.id and m.status = 'published' and private.module_completed(m.id, s.student_id)),
         (select max(e.occurred_at)::date from public.learning_events e
            join public.module_contents c on c.id = e.content_id
            join public.modules m on m.id = c.module_id
           where e.user_id = s.student_id and m.program_id = p.id)
    from students s cross join progs p;
end;
$$;

-- -----------------------------------------------------------------------------
-- Administration: Freischaltregeln (Oberfläche im CMS, Phase 9)
-- -----------------------------------------------------------------------------
create function public.admin_set_program_unlock_mode(p_program uuid, p_mode text)
returns void language plpgsql volatile security definer set search_path = '' as $$
begin
  if auth.uid() is null or not private.has_permission('content.manage') then
    raise exception 'not allowed' using errcode = '42501';
  end if;
  if p_mode not in ('monthly', 'all', 'manual') then
    raise exception 'invalid mode' using errcode = '22023';
  end if;
  update public.programs set unlock_mode = p_mode where id = p_program;
  if not found then raise exception 'not found' using errcode = 'P0002'; end if;
  perform private.audit('programs.unlock_mode', 'programs', p_program, null, jsonb_build_object('mode', p_mode));
end;
$$;

-- Freischaltung eines Moduls für eine Klasse oder Person ab einem Zeitpunkt
-- (p_available_from = null entfernt die Ausnahme).
create function public.admin_set_module_unlock(p_module uuid, p_class uuid, p_user uuid, p_available_from timestamptz)
returns void language plpgsql volatile security definer set search_path = '' as $$
begin
  if auth.uid() is null or not private.has_permission('content.manage') then
    raise exception 'not allowed' using errcode = '42501';
  end if;
  if num_nonnulls(p_class, p_user) <> 1 then
    raise exception 'invalid target' using errcode = '22023';
  end if;
  if p_available_from is null then
    delete from public.module_unlocks
     where module_id = p_module and class_id is not distinct from p_class and user_id is not distinct from p_user;
  elsif p_class is not null then
    insert into public.module_unlocks (module_id, class_id, available_from, created_by)
    values (p_module, p_class, p_available_from, auth.uid())
    on conflict (module_id, class_id) where class_id is not null
    do update set available_from = excluded.available_from, created_by = excluded.created_by;
  else
    insert into public.module_unlocks (module_id, user_id, available_from, created_by)
    values (p_module, p_user, p_available_from, auth.uid())
    on conflict (module_id, user_id) where user_id is not null
    do update set available_from = excluded.available_from, created_by = excluded.created_by;
  end if;
  perform private.audit('modules.unlock', 'modules', p_module, null,
    jsonb_build_object('class', p_class, 'user', p_user, 'available_from', p_available_from));
end;
$$;

-- -----------------------------------------------------------------------------
-- Startstruktur (ohne erfundene Inhalte)
-- -----------------------------------------------------------------------------
insert into public.programs (product_id, slug, scene, audience, content_locale, status, sort_order)
select p.id, v.slug, v.scene, v.audience, v.content_locale, v.status, p.sort_order
  from (values
    ('school_of_joy_de', 'school-of-joy-de', 'mountains', 'school', 'de', 'published'),
    ('school_of_joy_en', 'school-of-joy-en', 'london', 'school', 'en', 'published'),
    ('mental_vacation', 'mentaler-urlaub', 'beach', 'adults', 'de', 'published'),
    ('mental_fitness_youth', 'mentale-fitness', 'teal', 'youth', 'de', 'published'),
    ('resonanz_basics', 'resonanz-basics', 'mountains', 'all', 'de', 'draft')
  ) as v(key, slug, scene, audience, content_locale, status)
  join public.products p on p.key = v.key;

-- Titel wie Produktnamen; englische Titel bis zur Bestätigung unverändert.
insert into public.program_translations (program_id, locale, title)
select pr.id, loc, p.title ->> loc
  from public.programs pr
  join public.products p on p.id = pr.product_id
  cross join (values ('de'), ('en')) as l(loc);

-- School of Joy: 13 Module (Entwürfe). Titel 1–4 laut Vorlage (vorläufig),
-- übrige als Platzhalter. Englische Fassung: Titel noch nicht vorhanden.
insert into public.modules (program_id, position, is_placeholder)
select pr.id, n, not (pr.slug = 'school-of-joy-de' and n <= 4)
  from public.programs pr cross join generate_series(1, 13) n
 where pr.slug in ('school-of-joy-de', 'school-of-joy-en');

insert into public.module_translations (module_id, locale, title)
select m.id, pr.content_locale,
       case when m.is_placeholder then '[PLATZHALTER]'
            else (array['Ankommen', 'Meine Stärken', 'Gefühle verstehen', 'Miteinander wachsen'])[m.position] end
  from public.modules m join public.programs pr on pr.id = m.program_id;

-- -----------------------------------------------------------------------------
-- RLS
-- -----------------------------------------------------------------------------
alter table public.programs enable row level security;
alter table public.program_translations enable row level security;
alter table public.modules enable row level security;
alter table public.module_translations enable row level security;
alter table public.media_assets enable row level security;
alter table public.module_contents enable row level security;
alter table public.content_translations enable row level security;
alter table public.exercises enable row level security;
alter table public.exercise_translations enable row level security;
alter table public.exercise_responses enable row level security;
alter table public.module_unlocks enable row level security;
alter table public.user_progress enable row level security;
alter table public.learning_events enable row level security;
alter table public.module_notes enable row level security;
alter table public.bookmarks enable row level security;

revoke all on public.programs, public.program_translations, public.modules, public.module_translations,
  public.media_assets, public.module_contents, public.content_translations, public.exercises,
  public.exercise_translations, public.exercise_responses, public.module_unlocks, public.user_progress,
  public.learning_events, public.module_notes, public.bookmarks from anon;
-- Inhalte, Fortschritt und Antworten nur über geprüfte Funktionen schreiben.
revoke insert, update, delete, truncate on public.programs, public.program_translations, public.modules,
  public.module_translations, public.media_assets, public.module_contents, public.content_translations,
  public.exercises, public.exercise_translations, public.exercise_responses, public.module_unlocks,
  public.user_progress, public.learning_events from authenticated;
revoke update, truncate on public.bookmarks from authenticated;
revoke truncate on public.module_notes from authenticated;

create policy "programs visible" on public.programs for select to authenticated
  using (status = 'published' or (select private.has_permission('content.manage')));
create policy "program translations visible" on public.program_translations for select to authenticated
  using (exists (select 1 from public.programs pr where pr.id = program_id));

create policy "modules visible" on public.modules for select to authenticated
  using (
    (status = 'published' and exists (select 1 from public.programs pr where pr.id = program_id and pr.status = 'published'))
    or (select private.has_permission('content.manage')));
create policy "module translations visible" on public.module_translations for select to authenticated
  using (exists (select 1 from public.modules m where m.id = module_id));

create policy "media assets for editors" on public.media_assets for select to authenticated
  using ((select private.has_permission('content.manage')));

create policy "contents visible" on public.module_contents for select to authenticated
  using (private.can_view_content(id));
create policy "content translations visible" on public.content_translations for select to authenticated
  using (private.can_view_content(content_id));
create policy "exercises visible" on public.exercises for select to authenticated
  using (private.can_view_content(content_id));
create policy "exercise translations visible" on public.exercise_translations for select to authenticated
  using (exists (select 1 from public.exercises e where e.id = exercise_id and private.can_view_content(e.content_id)));

create policy "own responses" on public.exercise_responses for select to authenticated
  using (user_id = (select auth.uid()));
grant delete on public.exercise_responses to authenticated;
create policy "delete own responses" on public.exercise_responses for delete to authenticated
  using (user_id = (select auth.uid()));

create policy "unlocks for editors" on public.module_unlocks for select to authenticated
  using ((select private.has_permission('content.manage')));

create policy "own progress" on public.user_progress for select to authenticated
  using (user_id = (select auth.uid()));
create policy "own learning events" on public.learning_events for select to authenticated
  using (user_id = (select auth.uid()));

create policy "own notes read" on public.module_notes for select to authenticated
  using (user_id = (select auth.uid()));
create policy "own notes insert" on public.module_notes for insert to authenticated
  with check (user_id = (select auth.uid()) and private.can_view_module(module_id));
create policy "own notes update" on public.module_notes for update to authenticated
  using (user_id = (select auth.uid()))
  with check (user_id = (select auth.uid()) and private.can_view_module(module_id));
create policy "own notes delete" on public.module_notes for delete to authenticated
  using (user_id = (select auth.uid()));

create policy "own bookmarks read" on public.bookmarks for select to authenticated
  using (user_id = (select auth.uid()));
create policy "own bookmarks insert" on public.bookmarks for insert to authenticated
  with check (user_id = (select auth.uid()));
create policy "own bookmarks delete" on public.bookmarks for delete to authenticated
  using (user_id = (select auth.uid()));

-- -----------------------------------------------------------------------------
-- Funktionsrechte
-- -----------------------------------------------------------------------------
revoke all on function
  private.program_access_start(uuid, uuid), private.can_preview_program(uuid, uuid),
  private.module_available_from(uuid, uuid), private.module_is_available(uuid, uuid),
  private.can_view_module(uuid, uuid), private.can_view_content(uuid, uuid),
  private.can_learn_content(uuid, uuid), private.module_completed(uuid, uuid)
  from public, anon;
grant execute on function
  private.program_access_start(uuid, uuid), private.can_preview_program(uuid, uuid),
  private.module_available_from(uuid, uuid), private.module_is_available(uuid, uuid),
  private.can_view_module(uuid, uuid), private.can_view_content(uuid, uuid),
  private.can_learn_content(uuid, uuid), private.module_completed(uuid, uuid)
  to authenticated, service_role;

revoke all on function
  public.program_modules(uuid), public.my_programs(), public.content_media(uuid, text),
  public.record_progress(uuid, integer, boolean), public.reset_progress(uuid),
  public.save_exercise_response(uuid, jsonb), public.my_learning_stats(text),
  public.class_learning_overview(uuid), public.admin_set_program_unlock_mode(uuid, text),
  public.admin_set_module_unlock(uuid, uuid, uuid, timestamptz)
  from public, anon;
grant execute on function
  public.program_modules(uuid), public.my_programs(), public.content_media(uuid, text),
  public.record_progress(uuid, integer, boolean), public.reset_progress(uuid),
  public.save_exercise_response(uuid, jsonb), public.my_learning_stats(text),
  public.class_learning_overview(uuid), public.admin_set_program_unlock_mode(uuid, text),
  public.admin_set_module_unlock(uuid, uuid, uuid, timestamptz)
  to authenticated;
