-- Phase 9: Administration – CMS (Programme, Module, Inhalte, Übungen, Versionen), Medienverwaltung,
-- Support-Tickets, Benutzerverwaltung (nur Stammdaten), Kennzahlen, App-Einstellungen.
-- Freigegeben (2026-12-13):
--  * Medien in Supabase Storage (privat, EU), keine Zusatzanbieter, keine Umwandlung.
--  * Einfache Formatierung (Markdown-Teilmenge, kein HTML).
--  * Support minimal: nur Stammdaten, kein „Als Benutzer anmelden“; Anhänge nur Erwachsene (Bild/PDF ≤ 5 MB).
--  * Umfragen und Kalender folgen in Phase 9a.

-- -----------------------------------------------------------------------------
-- Berechtigungen
-- -----------------------------------------------------------------------------
insert into public.permissions (key, description) values
  ('support.manage', 'Support-Anfragen bearbeiten (ohne private Inhalte)')
on conflict (key) do nothing;
insert into public.role_permissions (role_key, permission_key) values
  ('super_admin', 'support.manage'),
  ('support', 'support.manage')
on conflict do nothing;

-- -----------------------------------------------------------------------------
-- Schemaanpassungen für das CMS
-- -----------------------------------------------------------------------------
-- Archivieren auch für Module und Inhalte; größere Positionsbereiche für sicheres Umsortieren.
alter table public.modules drop constraint modules_status_check;
alter table public.modules add constraint modules_status_check check (status in ('draft', 'published', 'archived'));
alter table public.modules drop constraint modules_position_check;
alter table public.modules add constraint modules_position_check check (position between 1 and 1000);
alter table public.module_contents drop constraint module_contents_status_check;
alter table public.module_contents add constraint module_contents_status_check
  check (status in ('draft', 'published', 'archived'));
alter table public.module_contents drop constraint module_contents_position_check;
alter table public.module_contents add constraint module_contents_position_check check (position between 1 and 1000);
alter table public.exercises drop constraint exercises_position_check;
alter table public.exercises add constraint exercises_position_check check (position between 1 and 1000);

alter table public.media_assets
  add column title text check (char_length(title) <= 120),
  add column original_name text check (char_length(original_name) <= 200),
  add column status text not null default 'ready' check (status in ('pending', 'ready'));

alter table public.programs
  add column cover_asset_id uuid references public.media_assets (id) on delete set null;

update storage.buckets set file_size_limit = 2147483648,
  allowed_mime_types = array['video/mp4', 'video/webm', 'audio/mpeg', 'audio/mp4', 'audio/aac', 'audio/ogg',
                             'application/pdf', 'image/jpeg', 'image/png', 'image/webp', 'text/vtt']
 where id = 'program-media';

-- -----------------------------------------------------------------------------
-- Versionshistorie (Schnappschüsse vor jeder Änderung)
-- -----------------------------------------------------------------------------
create table public.content_versions (
  id uuid primary key default gen_random_uuid(),
  entity_type text not null check (entity_type in ('program', 'module', 'content', 'exercise')),
  entity_id uuid not null,
  snapshot jsonb not null check (jsonb_typeof(snapshot) = 'object'),
  action text not null check (action ~ '^[a-z_]+$'),
  created_by uuid references public.profiles (id) on delete set null,
  created_at timestamptz not null default now()
);
create index content_versions_entity_idx on public.content_versions (entity_type, entity_id, created_at desc);
alter table public.content_versions enable row level security;
revoke all on public.content_versions from public, anon, authenticated;
grant select on public.content_versions to authenticated;
grant all on public.content_versions to service_role;
create policy "versions for editors" on public.content_versions for select to authenticated
  using ((select private.has_permission('content.manage')));

create function private.assert_editor(p_publish boolean default false)
returns void language plpgsql stable security definer set search_path = '' as $$
begin
  if auth.uid() is null or not private.has_permission('content.manage') or not private.account_active() then
    raise exception 'not allowed' using errcode = '42501';
  end if;
  if p_publish and not private.has_permission('content.publish') then
    raise exception 'publishing not allowed' using errcode = '42501';
  end if;
end;
$$;

create function private.cms_snapshot(p_type text, p_id uuid)
returns jsonb language sql stable security definer set search_path = '' as $$
  select case p_type
    when 'program' then (
      select to_jsonb(pr) || jsonb_build_object('translations', coalesce((
        select jsonb_agg(to_jsonb(t) - 'program_id' order by t.locale)
          from public.program_translations t where t.program_id = pr.id), '[]'::jsonb))
        from public.programs pr where pr.id = p_id)
    when 'module' then (
      select to_jsonb(m) || jsonb_build_object('translations', coalesce((
        select jsonb_agg(to_jsonb(t) - 'module_id' order by t.locale)
          from public.module_translations t where t.module_id = m.id), '[]'::jsonb))
        from public.modules m where m.id = p_id)
    when 'content' then (
      select to_jsonb(c) || jsonb_build_object('translations', coalesce((
        select jsonb_agg(to_jsonb(t) - 'content_id' order by t.locale)
          from public.content_translations t where t.content_id = c.id), '[]'::jsonb))
        from public.module_contents c where c.id = p_id)
    when 'exercise' then (
      select to_jsonb(e) || jsonb_build_object('translations', coalesce((
        select jsonb_agg(to_jsonb(t) - 'exercise_id' order by t.locale)
          from public.exercise_translations t where t.exercise_id = e.id), '[]'::jsonb))
        from public.exercises e where e.id = p_id)
  end
$$;

-- Hält den bisherigen Stand fest (höchstens 50 Fassungen je Element).
create function private.cms_record(p_type text, p_id uuid, p_action text)
returns void language plpgsql volatile security definer set search_path = '' as $$
declare v_snapshot jsonb := private.cms_snapshot(p_type, p_id);
begin
  if v_snapshot is null then return; end if;
  insert into public.content_versions (entity_type, entity_id, snapshot, action, created_by)
  values (p_type, p_id, v_snapshot, p_action, auth.uid());
  delete from public.content_versions
   where id in (select id from public.content_versions
                 where entity_type = p_type and entity_id = p_id
                 order by created_at desc offset 50);
end;
$$;

-- Prüft die Übersetzungsliste: [{locale, title, …}], mindestens eine Sprache, jede höchstens einmal.
create function private.cms_check_translations(p_translations jsonb)
returns void language plpgsql immutable set search_path = '' as $$
begin
  if p_translations is null or jsonb_typeof(p_translations) <> 'array' or jsonb_array_length(p_translations) = 0
     or jsonb_array_length(p_translations) > 2
     or exists (select 1 from jsonb_array_elements(p_translations) x
                 where coalesce(x ->> 'locale', '') not in ('de', 'en')
                    or char_length(btrim(coalesce(x ->> 'title', ''))) = 0)
     or (select count(distinct x ->> 'locale') from jsonb_array_elements(p_translations) x)
        <> jsonb_array_length(p_translations) then
    raise exception 'invalid translations' using errcode = '22023';
  end if;
end;
$$;

create function private.json_text_array(p_value jsonb)
returns text[] language sql immutable set search_path = '' as $$
  select coalesce(array(select btrim(v) from jsonb_array_elements_text(
    case when jsonb_typeof(p_value) = 'array' then p_value else '[]'::jsonb end) v where btrim(v) <> ''), '{}')
$$;

-- -----------------------------------------------------------------------------
-- Programme
-- -----------------------------------------------------------------------------
create function public.cms_save_program(
  p_id uuid, p_slug text, p_scene text, p_audience text, p_content_locale text, p_unlock_mode text,
  p_cover uuid, p_translations jsonb
) returns uuid language plpgsql volatile security definer set search_path = '' as $$
declare
  v_id uuid := p_id;
  v_product uuid;
  v_key text;
  v_title_de text;
begin
  perform private.assert_editor();
  perform private.cms_check_translations(p_translations);
  if p_slug is null or p_slug !~ '^[a-z0-9]+(-[a-z0-9]+)*$' or char_length(p_slug) > 60
     or p_scene not in ('mountains', 'london', 'beach', 'teal')
     or p_audience not in ('school', 'youth', 'adults', 'all')
     or p_content_locale not in ('de', 'en')
     or p_unlock_mode not in ('monthly', 'all', 'manual') then
    raise exception 'invalid input' using errcode = '22023';
  end if;
  if p_cover is not null and not exists (
       select 1 from public.media_assets a where a.id = p_cover and a.kind = 'image' and a.status = 'ready') then
    raise exception 'invalid cover' using errcode = '22023';
  end if;
  if exists (select 1 from public.programs where slug = p_slug and id is distinct from p_id) then
    raise exception 'slug taken' using errcode = 'RS410';
  end if;

  if v_id is null then
    v_key := left(replace(p_slug, '-', '_'), 40);
    if char_length(v_key) < 2 or exists (select 1 from public.products where key = v_key) then
      raise exception 'product key taken' using errcode = 'RS410';
    end if;
    v_title_de := coalesce(
      (select btrim(x ->> 'title') from jsonb_array_elements(p_translations) x where x ->> 'locale' = 'de'),
      (select btrim(x ->> 'title') from jsonb_array_elements(p_translations) x limit 1));
    insert into public.products (key, title, audience, is_published)
    values (v_key, (select jsonb_object_agg(x ->> 'locale', btrim(x ->> 'title'))
                      from jsonb_array_elements(p_translations) x) || jsonb_build_object('de', v_title_de),
            'all', false)
    returning id into v_product;
    insert into public.programs (product_id, slug, scene, audience, content_locale, unlock_mode, status,
                                 sort_order, cover_asset_id)
    values (v_product, p_slug, p_scene, p_audience, p_content_locale, p_unlock_mode, 'draft',
            coalesce((select max(sort_order) + 1 from public.programs), 0), p_cover)
    returning id into v_id;
  else
    if not exists (select 1 from public.programs where id = v_id) then
      raise exception 'not found' using errcode = 'P0002';
    end if;
    perform private.cms_record('program', v_id, 'update');
    update public.programs
       set slug = p_slug, scene = p_scene, audience = p_audience, content_locale = p_content_locale,
           unlock_mode = p_unlock_mode, cover_asset_id = p_cover
     where id = v_id;
  end if;

  delete from public.program_translations t
   where t.program_id = v_id
     and t.locale not in (select x ->> 'locale' from jsonb_array_elements(p_translations) x);
  insert into public.program_translations (program_id, locale, title, description, audience_label)
  select v_id, x ->> 'locale', btrim(x ->> 'title'), nullif(btrim(coalesce(x ->> 'description', '')), ''),
         nullif(btrim(coalesce(x ->> 'audience_label', '')), '')
    from jsonb_array_elements(p_translations) x
  on conflict (program_id, locale) do update
    set title = excluded.title, description = excluded.description, audience_label = excluded.audience_label;

  perform private.audit(case when p_id is null then 'cms.program_created' else 'cms.program_updated' end,
                        'programs', v_id);
  return v_id;
end;
$$;

-- -----------------------------------------------------------------------------
-- Module
-- -----------------------------------------------------------------------------
create function public.cms_save_module(
  p_id uuid, p_program uuid, p_unlock_after_days integer, p_is_placeholder boolean, p_translations jsonb
) returns uuid language plpgsql volatile security definer set search_path = '' as $$
declare v_id uuid := p_id; v_program uuid;
begin
  perform private.assert_editor();
  perform private.cms_check_translations(p_translations);
  if p_unlock_after_days is not null and p_unlock_after_days not between 0 and 3650 then
    raise exception 'invalid input' using errcode = '22023';
  end if;
  if v_id is null then
    if not exists (select 1 from public.programs where id = p_program) then
      raise exception 'not found' using errcode = 'P0002';
    end if;
    if (select count(*) from public.modules where program_id = p_program) >= 100 then
      raise exception 'limit reached' using errcode = 'RS429';
    end if;
    insert into public.modules (program_id, position, status, unlock_after_days, is_placeholder)
    values (p_program, coalesce((select max(position) + 1 from public.modules where program_id = p_program), 1),
            'draft', p_unlock_after_days, coalesce(p_is_placeholder, false))
    returning id, program_id into v_id, v_program;
  else
    select program_id into v_program from public.modules where id = v_id;
    if v_program is null then raise exception 'not found' using errcode = 'P0002'; end if;
    perform private.cms_record('module', v_id, 'update');
    update public.modules
       set unlock_after_days = p_unlock_after_days, is_placeholder = coalesce(p_is_placeholder, false)
     where id = v_id;
  end if;

  delete from public.module_translations t
   where t.module_id = v_id
     and t.locale not in (select x ->> 'locale' from jsonb_array_elements(p_translations) x);
  insert into public.module_translations (module_id, locale, title, description, intro, learning_goals,
                                          reflection_questions)
  select v_id, x ->> 'locale', btrim(x ->> 'title'), nullif(btrim(coalesce(x ->> 'description', '')), ''),
         nullif(btrim(coalesce(x ->> 'intro', '')), ''), private.json_text_array(x -> 'learning_goals'),
         private.json_text_array(x -> 'reflection_questions')
    from jsonb_array_elements(p_translations) x
  on conflict (module_id, locale) do update
    set title = excluded.title, description = excluded.description, intro = excluded.intro,
        learning_goals = excluded.learning_goals, reflection_questions = excluded.reflection_questions;

  perform private.audit(case when p_id is null then 'cms.module_created' else 'cms.module_updated' end,
                        'modules', v_id);
  return v_id;
end;
$$;

-- Modul duplizieren (als Entwurf ans Ende, mit Inhalten und Übungen; Medien werden geteilt).
create function public.cms_duplicate_module(p_id uuid)
returns uuid language plpgsql volatile security definer set search_path = '' as $$
declare
  v_src public.modules;
  v_new uuid;
  v_content record;
  v_new_content uuid;
  v_ex record;
  v_new_ex uuid;
begin
  perform private.assert_editor();
  select * into v_src from public.modules where id = p_id;
  if not found then raise exception 'not found' using errcode = 'P0002'; end if;
  if (select count(*) from public.modules where program_id = v_src.program_id) >= 100 then
    raise exception 'limit reached' using errcode = 'RS429';
  end if;
  insert into public.modules (program_id, position, status, unlock_after_days, is_placeholder)
  values (v_src.program_id, (select max(position) + 1 from public.modules where program_id = v_src.program_id),
          'draft', v_src.unlock_after_days, v_src.is_placeholder)
  returning id into v_new;
  insert into public.module_translations (module_id, locale, title, description, intro, learning_goals,
                                          reflection_questions)
  select v_new, t.locale, left(t.title, 110) || case t.locale when 'de' then ' (Kopie)' else ' (copy)' end,
         t.description, t.intro, t.learning_goals, t.reflection_questions
    from public.module_translations t where t.module_id = p_id;

  for v_content in select * from public.module_contents where module_id = p_id and status <> 'archived'
                    order by position loop
    insert into public.module_contents (module_id, position, kind, audience, media_asset_id, captions_asset_id,
                                        duration_seconds, is_required, status)
    values (v_new, v_content.position, v_content.kind, v_content.audience, v_content.media_asset_id,
            v_content.captions_asset_id, v_content.duration_seconds, v_content.is_required, 'draft')
    returning id into v_new_content;
    insert into public.content_translations (content_id, locale, title, body, learning_goals)
    select v_new_content, t.locale, t.title, t.body, t.learning_goals
      from public.content_translations t where t.content_id = v_content.id;
    for v_ex in select * from public.exercises where content_id = v_content.id order by position loop
      insert into public.exercises (content_id, position, type)
      values (v_new_content, v_ex.position, v_ex.type) returning id into v_new_ex;
      insert into public.exercise_translations (exercise_id, locale, definition)
      select v_new_ex, t.locale, t.definition from public.exercise_translations t where t.exercise_id = v_ex.id;
    end loop;
  end loop;

  perform private.audit('cms.module_duplicated', 'modules', v_new, null, jsonb_build_object('source', p_id));
  return v_new;
end;
$$;

-- -----------------------------------------------------------------------------
-- Inhalte
-- -----------------------------------------------------------------------------
create function private.media_fits(p_asset uuid, p_kinds text[])
returns boolean language sql stable security definer set search_path = '' as $$
  select p_asset is null or exists (
    select 1 from public.media_assets a where a.id = p_asset and a.kind = any (p_kinds) and a.status = 'ready')
$$;

create function public.cms_save_content(
  p_id uuid, p_module uuid, p_kind text, p_audience text, p_media uuid, p_captions uuid,
  p_duration integer, p_is_required boolean, p_translations jsonb
) returns uuid language plpgsql volatile security definer set search_path = '' as $$
declare v_id uuid := p_id; v_kind text;
begin
  perform private.assert_editor();
  perform private.cms_check_translations(p_translations);
  if p_kind not in ('text', 'video', 'audio', 'workbook', 'pdf', 'exercise', 'group_task', 'closing')
     or p_audience not in ('learner', 'teacher', 'parent')
     or (p_duration is not null and p_duration not between 0 and 86400)
     or exists (select 1 from jsonb_array_elements(p_translations) x
                 where char_length(coalesce(x ->> 'body', '')) > 20000 or char_length(x ->> 'title') > 160) then
    raise exception 'invalid input' using errcode = '22023';
  end if;
  if not private.media_fits(p_media, case p_kind
         when 'video' then array['video'] when 'audio' then array['audio']
         when 'pdf' then array['pdf'] when 'workbook' then array['pdf'] else array[]::text[] end)
     or not private.media_fits(p_captions, case when p_kind = 'video' then array['captions'] else array[]::text[] end) then
    raise exception 'media does not fit' using errcode = '22023';
  end if;

  if v_id is null then
    if not exists (select 1 from public.modules where id = p_module) then
      raise exception 'not found' using errcode = 'P0002';
    end if;
    if (select count(*) from public.module_contents where module_id = p_module) >= 200 then
      raise exception 'limit reached' using errcode = 'RS429';
    end if;
    insert into public.module_contents (module_id, position, kind, audience, media_asset_id, captions_asset_id,
                                        duration_seconds, is_required, status)
    values (p_module, coalesce((select max(position) + 1 from public.module_contents where module_id = p_module), 1),
            p_kind, p_audience, p_media, p_captions, p_duration, coalesce(p_is_required, true), 'draft')
    returning id into v_id;
  else
    select kind into v_kind from public.module_contents where id = v_id;
    if v_kind is null then raise exception 'not found' using errcode = 'P0002'; end if;
    -- Übungen hängen am Inhaltstyp: Wechsel nur, solange keine Übungen existieren.
    if v_kind <> p_kind and exists (select 1 from public.exercises where content_id = v_id) then
      raise exception 'content in use' using errcode = 'RS424';
    end if;
    perform private.cms_record('content', v_id, 'update');
    update public.module_contents
       set kind = p_kind, audience = p_audience, media_asset_id = p_media, captions_asset_id = p_captions,
           duration_seconds = p_duration, is_required = coalesce(p_is_required, true)
     where id = v_id;
  end if;

  delete from public.content_translations t
   where t.content_id = v_id
     and t.locale not in (select x ->> 'locale' from jsonb_array_elements(p_translations) x);
  insert into public.content_translations (content_id, locale, title, body, learning_goals)
  select v_id, x ->> 'locale', btrim(x ->> 'title'), nullif(coalesce(x ->> 'body', ''), ''),
         private.json_text_array(x -> 'learning_goals')
    from jsonb_array_elements(p_translations) x
  on conflict (content_id, locale) do update
    set title = excluded.title, body = excluded.body, learning_goals = excluded.learning_goals;

  perform private.audit(case when p_id is null then 'cms.content_created' else 'cms.content_updated' end,
                        'module_contents', v_id);
  return v_id;
end;
$$;

-- -----------------------------------------------------------------------------
-- Übungen (Definition je Sprache; Struktur prüft die App mit Zod)
-- -----------------------------------------------------------------------------
create function public.cms_save_exercise(p_id uuid, p_content uuid, p_type text, p_translations jsonb)
returns uuid language plpgsql volatile security definer set search_path = '' as $$
declare v_id uuid := p_id; v_type text;
begin
  perform private.assert_editor();
  if p_type not in ('single_choice', 'multiple_choice', 'free_text', 'scale', 'checklist', 'matching', 'reflection')
     or p_translations is null or jsonb_typeof(p_translations) <> 'array'
     or jsonb_array_length(p_translations) not between 1 and 2
     or exists (select 1 from jsonb_array_elements(p_translations) x
                 where coalesce(x ->> 'locale', '') not in ('de', 'en')
                    or jsonb_typeof(x -> 'definition') <> 'object'
                    or char_length(btrim(coalesce(x -> 'definition' ->> 'prompt', ''))) = 0
                    or pg_column_size(x -> 'definition') > 20000) then
    raise exception 'invalid input' using errcode = '22023';
  end if;
  if v_id is null then
    if not exists (select 1 from public.module_contents where id = p_content and kind in ('exercise', 'workbook')) then
      raise exception 'not found' using errcode = 'P0002';
    end if;
    if (select count(*) from public.exercises where content_id = p_content) >= 50 then
      raise exception 'limit reached' using errcode = 'RS429';
    end if;
    insert into public.exercises (content_id, position, type)
    values (p_content, coalesce((select max(position) + 1 from public.exercises where content_id = p_content), 1), p_type)
    returning id into v_id;
  else
    select type into v_type from public.exercises where id = v_id;
    if v_type is null then raise exception 'not found' using errcode = 'P0002'; end if;
    -- Typwechsel würde gespeicherte Antworten unlesbar machen.
    if v_type <> p_type and exists (select 1 from public.exercise_responses r where r.exercise_id = v_id) then
      raise exception 'exercise in use' using errcode = 'RS424';
    end if;
    perform private.cms_record('exercise', v_id, 'update');
    update public.exercises set type = p_type where id = v_id;
  end if;
  delete from public.exercise_translations t
   where t.exercise_id = v_id
     and t.locale not in (select x ->> 'locale' from jsonb_array_elements(p_translations) x);
  insert into public.exercise_translations (exercise_id, locale, definition)
  select v_id, x ->> 'locale', x -> 'definition' from jsonb_array_elements(p_translations) x
  on conflict (exercise_id, locale) do update set definition = excluded.definition;
  perform private.audit(case when p_id is null then 'cms.exercise_created' else 'cms.exercise_updated' end,
                        'exercises', v_id);
  return v_id;
end;
$$;

-- -----------------------------------------------------------------------------
-- Reihenfolge, Status, Löschen
-- -----------------------------------------------------------------------------
-- p_kind: programs (p_parent = null) | modules (Programm) | contents (Modul) | exercises (Inhalt).
-- p_ids muss genau alle Kinder enthalten.
create function public.cms_reorder(p_kind text, p_parent uuid, p_ids uuid[])
returns void language plpgsql volatile security definer set search_path = '' as $$
declare v_current uuid[];
begin
  perform private.assert_editor();
  v_current := case p_kind
    when 'programs' then array(select id from public.programs order by id)
    when 'modules' then array(select id from public.modules where program_id = p_parent order by id)
    when 'contents' then array(select id from public.module_contents where module_id = p_parent order by id)
    when 'exercises' then array(select id from public.exercises where content_id = p_parent order by id)
  end;
  if v_current is null or p_ids is null or cardinality(p_ids) <> cardinality(v_current)
     or (select array_agg(x order by x) from unnest(p_ids) x) is distinct from v_current then
    raise exception 'invalid order' using errcode = '22023';
  end if;
  if p_kind = 'programs' then
    update public.programs pr set sort_order = o.ord::integer - 1
      from unnest(p_ids) with ordinality o(id, ord) where pr.id = o.id;
  elsif p_kind = 'modules' then
    update public.modules set position = position + 500 where program_id = p_parent;
    update public.modules m set position = o.ord::integer
      from unnest(p_ids) with ordinality o(id, ord) where m.id = o.id;
  elsif p_kind = 'contents' then
    update public.module_contents set position = position + 500 where module_id = p_parent;
    update public.module_contents c set position = o.ord::integer
      from unnest(p_ids) with ordinality o(id, ord) where c.id = o.id;
  else
    update public.exercises set position = position + 500 where content_id = p_parent;
    update public.exercises e set position = o.ord::integer
      from unnest(p_ids) with ordinality o(id, ord) where e.id = o.id;
  end if;
  perform private.audit('cms.reordered', null, p_parent, null, jsonb_build_object('kind', p_kind));
end;
$$;

create function public.cms_set_status(p_entity text, p_id uuid, p_status text)
returns void language plpgsql volatile security definer set search_path = '' as $$
begin
  perform private.assert_editor(p_status = 'published');
  if p_entity not in ('program', 'module', 'content') or p_status not in ('draft', 'published', 'archived') then
    raise exception 'invalid input' using errcode = '22023';
  end if;
  perform private.cms_record(p_entity, p_id, 'status');
  if p_entity = 'program' then
    update public.programs set status = p_status where id = p_id;
  elsif p_entity = 'module' then
    update public.modules set status = p_status where id = p_id;
  else
    update public.module_contents set status = p_status where id = p_id;
  end if;
  if not found then raise exception 'not found' using errcode = 'P0002'; end if;
  perform private.audit('cms.status_changed', null, p_id, null,
                        jsonb_build_object('entity', p_entity, 'status', p_status));
end;
$$;

-- Löschen nur für Entwürfe ohne Lernspuren; sonst archivieren.
create function public.cms_delete(p_entity text, p_id uuid)
returns void language plpgsql volatile security definer set search_path = '' as $$
declare v_product uuid;
begin
  perform private.assert_editor();
  if p_entity = 'exercise' then
    if exists (select 1 from public.exercise_responses r where r.exercise_id = p_id) then
      raise exception 'exercise in use' using errcode = 'RS424';
    end if;
    delete from public.exercises where id = p_id;
  elsif p_entity = 'content' then
    if exists (select 1 from public.module_contents where id = p_id and status <> 'draft')
       or exists (select 1 from public.user_progress up where up.content_id = p_id)
       or exists (select 1 from public.exercise_responses r join public.exercises e on e.id = r.exercise_id
                   where e.content_id = p_id) then
      raise exception 'content in use' using errcode = 'RS424';
    end if;
    delete from public.module_contents where id = p_id;
  elsif p_entity = 'module' then
    if exists (select 1 from public.modules where id = p_id and status <> 'draft')
       or exists (select 1 from public.user_progress up join public.module_contents c on c.id = up.content_id
                   where c.module_id = p_id)
       or exists (select 1 from public.module_notes n where n.module_id = p_id) then
      raise exception 'module in use' using errcode = 'RS424';
    end if;
    delete from public.modules where id = p_id;
  elsif p_entity = 'program' then
    select product_id into v_product from public.programs where id = p_id and status = 'draft';
    if v_product is null or exists (select 1 from public.licenses l where l.product_id = v_product)
       or exists (select 1 from public.modules m where m.program_id = p_id and m.status <> 'draft') then
      raise exception 'program in use' using errcode = 'RS424';
    end if;
    delete from public.programs where id = p_id;
    delete from public.products where id = v_product;
  else
    raise exception 'invalid input' using errcode = '22023';
  end if;
  if not found then raise exception 'not found' using errcode = 'P0002'; end if;
  perform private.audit('cms.deleted', null, p_id, null, jsonb_build_object('entity', p_entity));
end;
$$;

-- Frühere Fassung wiederherstellen (aktueller Stand wird vorher gesichert). Status bleibt unverändert.
create function public.cms_restore_version(p_version uuid)
returns void language plpgsql volatile security definer set search_path = '' as $$
declare v public.content_versions; s jsonb;
begin
  perform private.assert_editor();
  select * into v from public.content_versions where id = p_version;
  if not found then raise exception 'not found' using errcode = 'P0002'; end if;
  s := v.snapshot;
  perform private.cms_record(v.entity_type, v.entity_id, 'restore');
  if v.entity_type = 'program' then
    update public.programs set scene = s ->> 'scene', audience = s ->> 'audience',
           content_locale = s ->> 'content_locale', unlock_mode = s ->> 'unlock_mode',
           cover_asset_id = case when exists (select 1 from public.media_assets a
                                               where a.id = (s ->> 'cover_asset_id')::uuid)
                                 then (s ->> 'cover_asset_id')::uuid end
     where id = v.entity_id;
    if not found then raise exception 'not found' using errcode = 'P0002'; end if;
    delete from public.program_translations where program_id = v.entity_id;
    insert into public.program_translations (program_id, locale, title, description, audience_label)
    select v.entity_id, x ->> 'locale', x ->> 'title', x ->> 'description', x ->> 'audience_label'
      from jsonb_array_elements(s -> 'translations') x;
  elsif v.entity_type = 'module' then
    update public.modules set unlock_after_days = (s ->> 'unlock_after_days')::integer,
           is_placeholder = (s ->> 'is_placeholder')::boolean
     where id = v.entity_id;
    if not found then raise exception 'not found' using errcode = 'P0002'; end if;
    delete from public.module_translations where module_id = v.entity_id;
    insert into public.module_translations (module_id, locale, title, description, intro, learning_goals,
                                            reflection_questions)
    select v.entity_id, x ->> 'locale', x ->> 'title', x ->> 'description', x ->> 'intro',
           private.json_text_array(x -> 'learning_goals'), private.json_text_array(x -> 'reflection_questions')
      from jsonb_array_elements(s -> 'translations') x;
  elsif v.entity_type = 'content' then
    if (select kind from public.module_contents where id = v.entity_id) is distinct from s ->> 'kind'
       and exists (select 1 from public.exercises where content_id = v.entity_id) then
      raise exception 'content in use' using errcode = 'RS424';
    end if;
    update public.module_contents set kind = s ->> 'kind', audience = s ->> 'audience',
           media_asset_id = case when exists (select 1 from public.media_assets a
                                               where a.id = (s ->> 'media_asset_id')::uuid)
                                 then (s ->> 'media_asset_id')::uuid end,
           captions_asset_id = case when exists (select 1 from public.media_assets a
                                                  where a.id = (s ->> 'captions_asset_id')::uuid)
                                    then (s ->> 'captions_asset_id')::uuid end,
           duration_seconds = (s ->> 'duration_seconds')::integer, is_required = (s ->> 'is_required')::boolean
     where id = v.entity_id;
    if not found then raise exception 'not found' using errcode = 'P0002'; end if;
    delete from public.content_translations where content_id = v.entity_id;
    insert into public.content_translations (content_id, locale, title, body, learning_goals)
    select v.entity_id, x ->> 'locale', x ->> 'title', x ->> 'body', private.json_text_array(x -> 'learning_goals')
      from jsonb_array_elements(s -> 'translations') x;
  else
    if (select type from public.exercises where id = v.entity_id) is distinct from s ->> 'type'
       and exists (select 1 from public.exercise_responses r where r.exercise_id = v.entity_id) then
      raise exception 'exercise in use' using errcode = 'RS424';
    end if;
    update public.exercises set type = s ->> 'type' where id = v.entity_id;
    if not found then raise exception 'not found' using errcode = 'P0002'; end if;
    delete from public.exercise_translations where exercise_id = v.entity_id;
    insert into public.exercise_translations (exercise_id, locale, definition)
    select v.entity_id, x ->> 'locale', x -> 'definition' from jsonb_array_elements(s -> 'translations') x;
  end if;
  perform private.audit('cms.restored', null, v.entity_id, null,
                        jsonb_build_object('entity', v.entity_type, 'version', p_version));
end;
$$;

-- -----------------------------------------------------------------------------
-- Medienverwaltung (Upload über kurz gültige, serverseitig erzeugte Upload-URL)
-- -----------------------------------------------------------------------------
create function private.media_limits(p_kind text)
returns table (max_bytes bigint, mimes text[]) language sql immutable set search_path = '' as $$
  select v.max_bytes, v.mimes from (values
    ('video', 2147483648::bigint, array['video/mp4', 'video/webm']),
    ('audio', 524288000::bigint, array['audio/mpeg', 'audio/mp4', 'audio/aac', 'audio/ogg']),
    ('pdf', 104857600::bigint, array['application/pdf']),
    ('image', 10485760::bigint, array['image/jpeg', 'image/png', 'image/webp']),
    ('captions', 1048576::bigint, array['text/vtt'])
  ) v(kind, max_bytes, mimes) where v.kind = p_kind
$$;

create function public.cms_create_media(
  p_kind text, p_mime text, p_size bigint, p_name text, p_title text default null, p_locale text default null
) returns jsonb language plpgsql volatile security definer set search_path = '' as $$
declare v_limit record; v_id uuid := gen_random_uuid(); v_path text; v_ext text;
begin
  perform private.assert_editor();
  select * into v_limit from private.media_limits(p_kind);
  if not found or not (p_mime = any (v_limit.mimes)) or p_size is null or p_size not between 1 and v_limit.max_bytes
     or (p_locale is not null and p_locale not in ('de', 'en')) then
    raise exception 'invalid file' using errcode = '22023';
  end if;
  if not private.hit_rate_limit('cms_upload', auth.uid()::text, 200, 3600) then
    raise exception 'rate limited' using errcode = 'RS429';
  end if;
  v_ext := case p_mime
    when 'video/mp4' then 'mp4' when 'video/webm' then 'webm' when 'audio/mpeg' then 'mp3'
    when 'audio/mp4' then 'm4a' when 'audio/aac' then 'aac' when 'audio/ogg' then 'ogg'
    when 'application/pdf' then 'pdf' when 'image/jpeg' then 'jpg' when 'image/png' then 'png'
    when 'image/webp' then 'webp' else 'vtt' end;
  v_path := 'cms/' || p_kind || '/' || v_id || '.' || v_ext;
  insert into public.media_assets (id, kind, storage_path, mime_type, size_bytes, locale, created_by, title,
                                   original_name, status)
  values (v_id, p_kind, v_path, p_mime, p_size, p_locale, auth.uid(),
          nullif(left(btrim(coalesce(p_title, '')), 120), ''), left(btrim(coalesce(p_name, '')), 200), 'pending');
  perform private.audit('cms.media_created', 'media_assets', v_id, null, jsonb_build_object('kind', p_kind));
  return jsonb_build_object('id', v_id, 'path', v_path);
end;
$$;

-- Nach erfolgreichem Upload (Server hat das Objekt geprüft) freigeben.
create function public.cms_media_ready(p_id uuid, p_duration integer default null)
returns void language plpgsql volatile security definer set search_path = '' as $$
begin
  perform private.assert_editor();
  update public.media_assets
     set status = 'ready', duration_seconds = coalesce(p_duration, duration_seconds)
   where id = p_id and status = 'pending';
  if not found then raise exception 'not found' using errcode = 'P0002'; end if;
end;
$$;

create function public.cms_update_media(p_id uuid, p_title text, p_locale text)
returns void language plpgsql volatile security definer set search_path = '' as $$
begin
  perform private.assert_editor();
  if p_locale is not null and p_locale not in ('de', 'en') then
    raise exception 'invalid input' using errcode = '22023';
  end if;
  update public.media_assets set title = nullif(left(btrim(coalesce(p_title, '')), 120), ''), locale = p_locale
   where id = p_id;
  if not found then raise exception 'not found' using errcode = 'P0002'; end if;
end;
$$;

-- Verwendung eines Mediums (Inhalte, Untertitel, Cover, Bilder im Text).
create function public.cms_media_usage(p_id uuid)
returns integer language plpgsql stable security definer set search_path = '' as $$
begin
  perform private.assert_editor();
  return (select count(*) from public.module_contents c where c.media_asset_id = p_id or c.captions_asset_id = p_id)
       + (select count(*) from public.programs pr where pr.cover_asset_id = p_id)
       + (select count(*) from public.content_translations t where position(('media:' || p_id::text) in coalesce(t.body, '')) > 0);
end;
$$;

-- Löschen nur ungenutzter Medien; gibt den Speicherpfad zurück (der Server entfernt die Datei).
create function public.cms_delete_media(p_id uuid)
returns text language plpgsql volatile security definer set search_path = '' as $$
declare v_path text;
begin
  perform private.assert_editor();
  if public.cms_media_usage(p_id) > 0 then
    raise exception 'media in use' using errcode = 'RS424';
  end if;
  delete from public.media_assets where id = p_id returning storage_path into v_path;
  if v_path is null then raise exception 'not found' using errcode = 'P0002'; end if;
  perform private.audit('cms.media_deleted', 'media_assets', p_id);
  return v_path;
end;
$$;

-- Speicherpfad für die Redaktion (Vorschau in der Medienverwaltung).
create function public.cms_media_path(p_id uuid)
returns table (storage_path text, mime_type text) language plpgsql stable security definer set search_path = '' as $$
begin
  perform private.assert_editor();
  return query select a.storage_path, a.mime_type from public.media_assets a where a.id = p_id;
end;
$$;

-- Bild aus einem Inhaltstext: nur, wenn der Inhalt sichtbar ist und das Bild darin vorkommt.
create function public.content_image(p_content uuid, p_asset uuid)
returns table (storage_path text, mime_type text) language sql stable security definer set search_path = '' as $$
  select a.storage_path, a.mime_type
    from public.media_assets a
   where a.id = p_asset and a.kind = 'image' and a.status = 'ready'
     and private.can_view_content(p_content)
     and exists (select 1 from public.content_translations t
                  where t.content_id = p_content
                    and position(('media:' || p_asset::text) in coalesce(t.body, '')) > 0)
$$;

-- Programmcover: für Angemeldete, sofern das Programm sichtbar ist.
create function public.program_cover(p_program uuid)
returns table (storage_path text, mime_type text) language sql stable security definer set search_path = '' as $$
  select a.storage_path, a.mime_type
    from public.programs pr
    join public.media_assets a on a.id = pr.cover_asset_id and a.status = 'ready'
   where pr.id = p_program and auth.uid() is not null
     and (pr.status = 'published' or private.has_permission('content.manage'))
$$;

-- -----------------------------------------------------------------------------
-- Support-Tickets
-- -----------------------------------------------------------------------------
create table public.support_tickets (
  id uuid primary key default gen_random_uuid(),
  requester_id uuid references public.profiles (id) on delete set null,
  topic text not null check (topic in
    ('classes', 'access', 'products', 'analytics', 'technical', 'privacy', 'feedback', 'other')),
  subject text not null check (char_length(subject) between 3 and 120),
  status text not null default 'open' check (status in ('open', 'in_progress', 'waiting', 'resolved', 'closed')),
  priority text not null default 'normal' check (priority in ('low', 'normal', 'high', 'urgent')),
  assignee_id uuid references public.profiles (id) on delete set null,
  is_demo boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  last_activity_at timestamptz not null default now(),
  closed_at timestamptz
);
create index support_tickets_requester_idx on public.support_tickets (requester_id, last_activity_at desc);
create index support_tickets_status_idx on public.support_tickets (status, last_activity_at desc);
create trigger support_tickets_updated_at before update on public.support_tickets
  for each row execute function private.set_updated_at();

create table public.support_messages (
  id uuid primary key default gen_random_uuid(),
  ticket_id uuid not null references public.support_tickets (id) on delete cascade,
  author_id uuid references public.profiles (id) on delete set null,
  body text not null check (char_length(body) between 1 and 5000),
  is_internal boolean not null default false,
  is_staff boolean not null default false,
  created_at timestamptz not null default now()
);
create index support_messages_ticket_idx on public.support_messages (ticket_id, created_at);

create table public.support_attachments (
  id uuid primary key default gen_random_uuid(),
  ticket_id uuid not null references public.support_tickets (id) on delete cascade,
  storage_path text not null unique check (storage_path ~ '^[A-Za-z0-9/_.-]{3,255}$'),
  mime_type text not null check (mime_type in ('image/jpeg', 'image/png', 'image/webp', 'application/pdf')),
  size_bytes bigint not null check (size_bytes between 1 and 5242880),
  original_name text check (char_length(original_name) <= 200),
  status text not null default 'pending' check (status in ('pending', 'ready')),
  uploaded_by uuid references public.profiles (id) on delete set null,
  created_at timestamptz not null default now()
);
create index support_attachments_ticket_idx on public.support_attachments (ticket_id);

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('support-attachments', 'support-attachments', false, 5242880,
        array['image/jpeg', 'image/png', 'image/webp', 'application/pdf'])
on conflict (id) do nothing;

alter table public.support_tickets enable row level security;
alter table public.support_messages enable row level security;
alter table public.support_attachments enable row level security;
revoke all on public.support_tickets, public.support_messages, public.support_attachments
  from public, anon, authenticated;
grant all on public.support_tickets, public.support_messages, public.support_attachments to service_role;

create function private.is_support(p_user uuid default auth.uid())
returns boolean language sql stable security definer set search_path = '' as $$
  select p_user is not null and private.has_permission('support.manage', null, p_user) and private.account_active(p_user)
$$;

-- Zugriff auf ein Ticket: anfragende Person oder Support.
create function private.ticket_access(p_ticket uuid)
returns text language sql stable security definer set search_path = '' as $$
  select case
    when auth.uid() is null then null
    when private.is_support() and exists (select 1 from public.support_tickets where id = p_ticket) then 'staff'
    when exists (select 1 from public.support_tickets t where t.id = p_ticket and t.requester_id = auth.uid())
      then 'requester'
  end
$$;

create function public.create_support_ticket(p_topic text, p_subject text, p_body text)
returns uuid language plpgsql volatile security definer set search_path = '' as $$
declare v_id uuid;
begin
  if auth.uid() is null or not private.account_active() then
    raise exception 'not allowed' using errcode = '42501';
  end if;
  if p_topic not in ('classes', 'access', 'products', 'analytics', 'technical', 'privacy', 'feedback', 'other')
     or char_length(btrim(coalesce(p_subject, ''))) not between 3 and 120
     or char_length(btrim(coalesce(p_body, ''))) not between 1 and 5000 then
    raise exception 'invalid input' using errcode = '22023';
  end if;
  if not private.hit_rate_limit('support_ticket', auth.uid()::text, 5, 3600)
     or (select count(*) from public.support_tickets
          where requester_id = auth.uid() and status not in ('resolved', 'closed')) >= 10 then
    raise exception 'rate limited' using errcode = 'RS429';
  end if;
  insert into public.support_tickets (requester_id, topic, subject, is_demo,
                                      priority)
  values (auth.uid(), p_topic, btrim(p_subject), private.is_demo_user(),
          case when p_topic = 'privacy' then 'high' else 'normal' end)
  returning id into v_id;
  insert into public.support_messages (ticket_id, author_id, body) values (v_id, auth.uid(), btrim(p_body));
  return v_id;
end;
$$;

create function public.my_support_tickets()
returns table (id uuid, topic text, subject text, status text, created_at timestamptz,
               last_activity_at timestamptz, has_staff_reply boolean)
language sql stable security definer set search_path = '' as $$
  select t.id, t.topic, t.subject, t.status, t.created_at, t.last_activity_at,
         exists (select 1 from public.support_messages m
                  where m.ticket_id = t.id and m.is_staff and not m.is_internal)
    from public.support_tickets t
   where t.requester_id = auth.uid()
   order by t.last_activity_at desc
   limit 100
$$;

-- Ticket mit Verlauf. Interne Notizen nur für Support. Zur anfragenden Person nur Stammdaten.
create function public.support_ticket_detail(p_ticket uuid)
returns jsonb language plpgsql stable security definer set search_path = '' as $$
declare v_access text := private.ticket_access(p_ticket); v_t public.support_tickets;
begin
  if v_access is null then raise exception 'not allowed' using errcode = '42501'; end if;
  select * into v_t from public.support_tickets where id = p_ticket;
  return jsonb_build_object(
    'id', v_t.id, 'topic', v_t.topic, 'subject', v_t.subject, 'status', v_t.status,
    'priority', case when v_access = 'staff' then v_t.priority end,
    'created_at', v_t.created_at, 'is_staff', v_access = 'staff', 'is_demo', v_t.is_demo,
    'assignee_id', case when v_access = 'staff' then v_t.assignee_id end,
    'assignee_name', case when v_access = 'staff' then
      (select p.display_name from public.profiles p where p.id = v_t.assignee_id) end,
    'requester', case when v_access = 'staff' then (
      select jsonb_build_object(
        'id', p.id, 'name', coalesce(p.display_name, p.username), 'account_kind', p.account_kind,
        'roles', coalesce((select array_agg(distinct r.role_key order by r.role_key)
                             from private.active_roles(p.id) r), '{}'),
        'schools', coalesce((select array_agg(distinct s.name order by s.name)
                               from public.school_memberships sm join public.schools s on s.id = sm.school_id
                              where sm.user_id = p.id and sm.status = 'active'), '{}'))
        from public.profiles p where p.id = v_t.requester_id) end,
    'messages', coalesce((
      select jsonb_agg(jsonb_build_object(
               'id', m.id, 'body', m.body, 'is_internal', m.is_internal, 'is_staff', m.is_staff,
               'is_mine', m.author_id = auth.uid(),
               'author', case when m.is_staff then coalesce(
                   case when v_access = 'staff' then (select p.display_name from public.profiles p where p.id = m.author_id) end,
                   '') else coalesce((select coalesce(p.display_name, p.username) from public.profiles p
                                       where p.id = m.author_id), '') end,
               'created_at', m.created_at) order by m.created_at)
        from public.support_messages m
       where m.ticket_id = p_ticket and (v_access = 'staff' or not m.is_internal)), '[]'::jsonb),
    'attachments', coalesce((
      select jsonb_agg(jsonb_build_object('id', a.id, 'name', a.original_name, 'mime_type', a.mime_type,
                                          'size_bytes', a.size_bytes, 'created_at', a.created_at)
                       order by a.created_at)
        from public.support_attachments a where a.ticket_id = p_ticket and a.status = 'ready'), '[]'::jsonb));
end;
$$;

create function public.add_support_message(p_ticket uuid, p_body text, p_internal boolean default false)
returns uuid language plpgsql volatile security definer set search_path = '' as $$
declare v_access text := private.ticket_access(p_ticket); v_id uuid; v_status text;
begin
  if v_access is null or not private.account_active() then
    raise exception 'not allowed' using errcode = '42501';
  end if;
  if char_length(btrim(coalesce(p_body, ''))) not between 1 and 5000 then
    raise exception 'invalid input' using errcode = '22023';
  end if;
  if coalesce(p_internal, false) and v_access <> 'staff' then
    raise exception 'not allowed' using errcode = '42501';
  end if;
  select status into v_status from public.support_tickets where id = p_ticket;
  if v_access = 'requester' and v_status = 'closed' then
    raise exception 'ticket closed' using errcode = 'RS423';
  end if;
  if not private.hit_rate_limit('support_message', auth.uid()::text, 30, 3600) then
    raise exception 'rate limited' using errcode = 'RS429';
  end if;
  insert into public.support_messages (ticket_id, author_id, body, is_internal, is_staff)
  values (p_ticket, auth.uid(), btrim(p_body), coalesce(p_internal, false), v_access = 'staff')
  returning id into v_id;
  update public.support_tickets
     set last_activity_at = now(),
         status = case
           when v_access = 'requester' and status in ('waiting', 'resolved') then 'open'
           when v_access = 'staff' and not coalesce(p_internal, false) and status in ('open', 'in_progress') then 'waiting'
           else status end
   where id = p_ticket;
  if v_access = 'staff' then
    perform private.audit('support.replied', 'support_tickets', p_ticket, null,
                          jsonb_build_object('internal', coalesce(p_internal, false)));
  end if;
  return v_id;
end;
$$;

create function public.update_support_ticket(p_ticket uuid, p_status text, p_priority text, p_assignee uuid)
returns void language plpgsql volatile security definer set search_path = '' as $$
begin
  if not private.is_support() then raise exception 'not allowed' using errcode = '42501'; end if;
  if p_status not in ('open', 'in_progress', 'waiting', 'resolved', 'closed')
     or p_priority not in ('low', 'normal', 'high', 'urgent')
     or (p_assignee is not null and not private.is_support(p_assignee)) then
    raise exception 'invalid input' using errcode = '22023';
  end if;
  update public.support_tickets
     set status = p_status, priority = p_priority, assignee_id = p_assignee, last_activity_at = now(),
         closed_at = case when p_status = 'closed' then coalesce(closed_at, now()) end
   where id = p_ticket;
  if not found then raise exception 'not found' using errcode = 'P0002'; end if;
  perform private.audit('support.updated', 'support_tickets', p_ticket, null,
                        jsonb_build_object('status', p_status, 'priority', p_priority, 'assignee', p_assignee));
end;
$$;

-- Bearbeitung durch die anfragende Person: als erledigt markieren.
create function public.close_my_support_ticket(p_ticket uuid)
returns void language plpgsql volatile security definer set search_path = '' as $$
begin
  update public.support_tickets set status = 'resolved', last_activity_at = now()
   where id = p_ticket and requester_id = auth.uid() and status not in ('resolved', 'closed');
  if not found then raise exception 'not allowed' using errcode = '42501'; end if;
end;
$$;

create function public.support_queue(p_status text default null, p_mine boolean default false)
returns table (id uuid, topic text, subject text, status text, priority text, requester_name text,
               requester_kind text, assignee_name text, created_at timestamptz, last_activity_at timestamptz,
               is_demo boolean, waiting_for_staff boolean)
language plpgsql stable security definer set search_path = '' as $$
begin
  if not private.is_support() then raise exception 'not allowed' using errcode = '42501'; end if;
  return query
    select t.id, t.topic, t.subject, t.status, t.priority, coalesce(rp.display_name, rp.username),
           rp.account_kind, ap.display_name, t.created_at, t.last_activity_at, t.is_demo,
           coalesce((select not m.is_staff from public.support_messages m
                      where m.ticket_id = t.id and not m.is_internal order by m.created_at desc limit 1), false)
      from public.support_tickets t
      left join public.profiles rp on rp.id = t.requester_id
      left join public.profiles ap on ap.id = t.assignee_id
     where (p_status is null and t.status not in ('resolved', 'closed') or t.status = p_status)
       and (not coalesce(p_mine, false) or t.assignee_id = auth.uid())
     order by case t.priority when 'urgent' then 0 when 'high' then 1 when 'normal' then 2 else 3 end,
              t.last_activity_at desc
     limit 300;
end;
$$;

create function public.support_staff()
returns table (id uuid, name text) language plpgsql stable security definer set search_path = '' as $$
begin
  if not private.is_support() then raise exception 'not allowed' using errcode = '42501'; end if;
  return query
    select distinct p.id, coalesce(p.display_name, '')
      from public.user_roles ur
      join public.role_permissions rp on rp.role_key = ur.role_key and rp.permission_key = 'support.manage'
      join public.profiles p on p.id = ur.user_id and p.access_disabled_at is null
     where ur.revoked_at is null and (ur.expires_at is null or ur.expires_at > now()) and ur.school_id is null
     order by 2;
end;
$$;

-- Anhänge: nur Erwachsene (anfragende Person) bzw. Support, Bild/PDF, ≤ 5 MB, ≤ 5 je Ticket.
create function public.create_support_attachment(p_ticket uuid, p_mime text, p_size bigint, p_name text)
returns jsonb language plpgsql volatile security definer set search_path = '' as $$
declare v_access text := private.ticket_access(p_ticket); v_id uuid := gen_random_uuid(); v_path text;
begin
  if v_access is null or not private.account_active()
     or exists (select 1 from public.profiles where id = auth.uid() and account_kind = 'student') then
    raise exception 'not allowed' using errcode = '42501';
  end if;
  if p_mime not in ('image/jpeg', 'image/png', 'image/webp', 'application/pdf')
     or p_size is null or p_size not between 1 and 5242880 then
    raise exception 'invalid file' using errcode = '22023';
  end if;
  if (select count(*) from public.support_attachments where ticket_id = p_ticket) >= 5
     or not private.hit_rate_limit('support_attachment', auth.uid()::text, 20, 3600) then
    raise exception 'limit reached' using errcode = 'RS429';
  end if;
  v_path := 'tickets/' || p_ticket || '/' || v_id || case p_mime
    when 'image/jpeg' then '.jpg' when 'image/png' then '.png' when 'image/webp' then '.webp' else '.pdf' end;
  insert into public.support_attachments (id, ticket_id, storage_path, mime_type, size_bytes, original_name, uploaded_by)
  values (v_id, p_ticket, v_path, p_mime, p_size, left(btrim(coalesce(p_name, '')), 200), auth.uid());
  return jsonb_build_object('id', v_id, 'path', v_path);
end;
$$;

create function public.support_attachment_ready(p_id uuid)
returns void language plpgsql volatile security definer set search_path = '' as $$
begin
  update public.support_attachments set status = 'ready'
   where id = p_id and uploaded_by = auth.uid() and status = 'pending';
  if not found then raise exception 'not found' using errcode = 'P0002'; end if;
  update public.support_tickets set last_activity_at = now()
   where id = (select ticket_id from public.support_attachments where id = p_id);
end;
$$;

create function public.support_attachment_path(p_id uuid)
returns table (storage_path text, mime_type text, original_name text)
language sql stable security definer set search_path = '' as $$
  select a.storage_path, a.mime_type, a.original_name
    from public.support_attachments a
   where a.id = p_id and a.status = 'ready' and private.ticket_access(a.ticket_id) is not null
$$;

-- Löschfrist: Anhänge 90 Tage nach Abschluss (Aufruf per Zeitplan mit Service-Rolle, Phase 10).
create function private.collect_expired_support_attachments()
returns table (storage_path text) language sql volatile security definer set search_path = '' as $$
  delete from public.support_attachments a
   using public.support_tickets t
   where t.id = a.ticket_id and t.status = 'closed' and t.closed_at < now() - interval '90 days'
  returning a.storage_path
$$;

-- -----------------------------------------------------------------------------
-- Benutzerverwaltung (nur Stammdaten, keine privaten Inhalte, keine Übernahme)
-- -----------------------------------------------------------------------------
create function public.admin_search_users(p_query text default null, p_role text default null, p_limit integer default 50)
returns table (id uuid, display_name text, username text, account_kind text, is_demo boolean,
               access_disabled boolean, roles text[], schools text[], created_at timestamptz)
language plpgsql stable security definer set search_path = '' as $$
declare v_q text := nullif(btrim(coalesce(p_query, '')), '');
begin
  if auth.uid() is null or not private.has_permission('users.read') then
    raise exception 'not allowed' using errcode = '42501';
  end if;
  if v_q is not null and char_length(v_q) > 120 then raise exception 'invalid input' using errcode = '22023'; end if;
  return query
    select p.id, p.display_name, p.username::text, p.account_kind, p.is_demo, p.access_disabled_at is not null,
           coalesce((select array_agg(distinct r.role_key order by r.role_key) from private.active_roles(p.id) r), '{}'),
           coalesce((select array_agg(distinct s.name order by s.name)
                       from public.school_memberships sm join public.schools s on s.id = sm.school_id
                      where sm.user_id = p.id and sm.status = 'active'), '{}'),
           p.created_at
      from public.profiles p
     where (v_q is null
            or p.display_name ilike '%' || replace(replace(v_q, '%', '\%'), '_', '\_') || '%'
            or p.username::text ilike '%' || replace(replace(v_q, '%', '\%'), '_', '\_') || '%'
            or (p.account_kind = 'adult' and exists (select 1 from auth.users u
                                                      where u.id = p.id and lower(u.email) = lower(v_q))))
       and (p_role is null or private.has_role(p_role, p.id))
     order by p.created_at desc
     limit least(greatest(coalesce(p_limit, 50), 1), 200);
end;
$$;

create function public.admin_user_detail(p_user uuid)
returns jsonb language plpgsql stable security definer set search_path = '' as $$
declare v_p public.profiles;
begin
  if auth.uid() is null or not private.has_permission('users.read') then
    raise exception 'not allowed' using errcode = '42501';
  end if;
  select * into v_p from public.profiles where id = p_user;
  if not found then raise exception 'not found' using errcode = 'P0002'; end if;
  return jsonb_build_object(
    'id', v_p.id, 'display_name', v_p.display_name, 'username', v_p.username, 'account_kind', v_p.account_kind,
    'locale', v_p.locale, 'is_demo', v_p.is_demo, 'created_at', v_p.created_at,
    'access_disabled_at', v_p.access_disabled_at, 'is_self', v_p.id = auth.uid(),
    'email', case when v_p.account_kind = 'adult' then (select u.email from auth.users u where u.id = v_p.id) end,
    'roles', coalesce((
      select jsonb_agg(jsonb_build_object('id', ur.id, 'role', ur.role_key, 'school', s.name,
                                          'granted_at', ur.granted_at, 'expires_at', ur.expires_at)
                       order by ur.granted_at)
        from public.user_roles ur left join public.schools s on s.id = ur.school_id
       where ur.user_id = v_p.id and ur.revoked_at is null), '[]'::jsonb),
    'schools', coalesce((
      select jsonb_agg(jsonb_build_object('name', s.name, 'role', sm.member_role, 'status', sm.status) order by s.name)
        from public.school_memberships sm join public.schools s on s.id = sm.school_id
       where sm.user_id = v_p.id), '[]'::jsonb),
    'classes', coalesce((
      select jsonb_agg(jsonb_build_object('name', c.name, 'school', s.name, 'status', cm.status) order by c.name)
        from public.class_memberships cm join public.classes c on c.id = cm.class_id
        join public.schools s on s.id = c.school_id
       where cm.student_id = v_p.id), '[]'::jsonb),
    'parent_links', (select count(*) from public.parent_student_links l
                      where (l.parent_id = v_p.id or l.student_id = v_p.id) and l.status = 'active'),
    'licenses', (select count(*) from public.licenses l where l.user_id = v_p.id and l.status = 'active'));
end;
$$;

-- Konto sperren/entsperren (nicht das eigene; protokolliert, Begründung Pflicht).
create function public.admin_set_account_access(p_user uuid, p_enabled boolean, p_reason text)
returns void language plpgsql volatile security definer set search_path = '' as $$
begin
  if auth.uid() is null or not private.has_permission('users.manage_roles') then
    raise exception 'not allowed' using errcode = '42501';
  end if;
  if p_user = auth.uid() then raise exception 'own account' using errcode = '42501'; end if;
  if char_length(btrim(coalesce(p_reason, ''))) not between 3 and 500 then
    raise exception 'invalid input' using errcode = '22023';
  end if;
  update public.profiles
     set access_disabled_at = case when p_enabled then null else coalesce(access_disabled_at, now()) end
   where id = p_user;
  if not found then raise exception 'not found' using errcode = 'P0002'; end if;
  perform private.audit(case when p_enabled then 'users.access_enabled' else 'users.access_disabled' end,
                        'profiles', p_user, null, jsonb_build_object('reason', btrim(p_reason)));
end;
$$;

-- -----------------------------------------------------------------------------
-- Kennzahlen (nur Verwaltungsdaten, keine privaten Inhalte, keine Stimmungen)
-- -----------------------------------------------------------------------------
create function public.admin_stats()
returns jsonb language plpgsql stable security definer set search_path = '' as $$
begin
  if auth.uid() is null or not private.is_admin() then
    raise exception 'not allowed' using errcode = '42501';
  end if;
  return jsonb_build_object(
    'users', (select count(*) from public.profiles where not is_demo),
    'students', (select count(*) from public.profiles where account_kind = 'student' and not is_demo),
    'teachers', (select count(distinct ur.user_id) from public.user_roles ur
                  where ur.role_key = 'teacher' and ur.revoked_at is null),
    'parents', (select count(distinct ur.user_id) from public.user_roles ur
                 where ur.role_key = 'parent' and ur.revoked_at is null),
    'private', (select count(distinct ur.user_id) from public.user_roles ur
                 where ur.role_key = 'private_participant' and ur.revoked_at is null),
    'schools', (select count(*) from public.schools where archived_at is null and not is_demo),
    'classes', (select count(*) from public.classes c join public.schools s on s.id = c.school_id
                 where c.archived_at is null and not s.is_demo),
    'programs_published', (select count(*) from public.programs where status = 'published'),
    'contents_draft', (select count(*) from public.module_contents where status = 'draft'),
    'tickets_open', (select count(*) from public.support_tickets where status in ('open', 'in_progress')),
    'reports_open', (select count(*) from public.content_reports where status = 'open'),
    'active_learners_7d', (select count(distinct le.user_id) from public.learning_events le
                            join public.profiles p on p.id = le.user_id and not p.is_demo
                           where le.occurred_at > now() - interval '7 days'));
end;
$$;

-- -----------------------------------------------------------------------------
-- App-Einstellungen (nur freigegebene Schlüssel, Werte geprüft)
-- -----------------------------------------------------------------------------
create function public.admin_settings()
returns table (key text, value jsonb, updated_at timestamptz)
language plpgsql stable security definer set search_path = '' as $$
begin
  if auth.uid() is null or not private.has_permission('settings.manage') then
    raise exception 'not allowed' using errcode = '42501';
  end if;
  return query select s.key, s.value, s.updated_at from public.app_settings s
                where s.key in ('learning.weekly_goal', 'growth.points') order by s.key;
end;
$$;

create function public.admin_set_setting(p_key text, p_value jsonb)
returns void language plpgsql volatile security definer set search_path = '' as $$
begin
  if auth.uid() is null or not private.has_permission('settings.manage') then
    raise exception 'not allowed' using errcode = '42501';
  end if;
  if p_key = 'learning.weekly_goal' then
    if jsonb_typeof(p_value) <> 'number' or (p_value #>> '{}')::numeric not between 1 and 50
       or (p_value #>> '{}')::numeric <> trunc((p_value #>> '{}')::numeric) then
      raise exception 'invalid input' using errcode = '22023';
    end if;
  elsif p_key = 'growth.points' then
    if jsonb_typeof(p_value) <> 'object'
       or exists (select 1 from jsonb_each(p_value) e
                   where e.key not in ('content', 'module', 'goal', 'project_task', 'project')
                      or jsonb_typeof(e.value) <> 'number'
                      or (e.value #>> '{}')::numeric not between 0 and 100
                      or (e.value #>> '{}')::numeric <> trunc((e.value #>> '{}')::numeric)) then
      raise exception 'invalid input' using errcode = '22023';
    end if;
  else
    raise exception 'unknown setting' using errcode = '22023';
  end if;
  update public.app_settings set value = p_value, updated_by = auth.uid() where key = p_key;
  if not found then raise exception 'not found' using errcode = 'P0002'; end if;
  perform private.audit('settings.updated', 'app_settings', null, null,
                        jsonb_build_object('key', p_key, 'value', p_value));
end;
$$;

-- -----------------------------------------------------------------------------
-- Rechte
-- -----------------------------------------------------------------------------
do $$
declare r record;
begin
  for r in
    select p.oid::regprocedure as sig from pg_proc p join pg_namespace n on n.oid = p.pronamespace
     where n.nspname = 'private' and p.proname in (
       'assert_editor', 'cms_snapshot', 'cms_record', 'cms_check_translations', 'json_text_array', 'media_fits',
       'media_limits', 'is_support', 'ticket_access', 'collect_expired_support_attachments')
  loop
    execute format('revoke all on function %s from public, anon, authenticated', r.sig);
  end loop;
  for r in
    select p.oid::regprocedure as sig from pg_proc p join pg_namespace n on n.oid = p.pronamespace
     where n.nspname = 'public' and p.proname in (
       'cms_save_program', 'cms_save_module', 'cms_duplicate_module', 'cms_save_content', 'cms_save_exercise',
       'cms_reorder', 'cms_set_status', 'cms_delete', 'cms_restore_version', 'cms_create_media',
       'cms_media_ready', 'cms_update_media', 'cms_media_usage', 'cms_delete_media', 'cms_media_path',
       'content_image', 'program_cover', 'create_support_ticket', 'my_support_tickets', 'support_ticket_detail',
       'add_support_message', 'update_support_ticket', 'close_my_support_ticket', 'support_queue',
       'support_staff', 'create_support_attachment', 'support_attachment_ready', 'support_attachment_path',
       'admin_search_users', 'admin_user_detail', 'admin_set_account_access', 'admin_stats', 'admin_settings',
       'admin_set_setting')
  loop
    execute format('revoke all on function %s from public, anon', r.sig);
    execute format('grant execute on function %s to authenticated, service_role', r.sig);
  end loop;
end;
$$;
