-- Phase 9a: Umfragen (§32), Feedback und Veranstaltungen/Kalender (§33).
-- Freigegeben (2026-12-14):
--  * Umfragen erstellen Admins (global/Schule) und Lehrkräfte (eigene Klassen). Schüler:innen erhalten nur
--    anonyme Umfragen; namentliche Umfragen nur für Erwachsene.
--  * Anonyme Ergebnisse erst ab 5 Antworten, Freitext erst ab 10 (zufällige Reihenfolge, ohne Zeitstempel);
--    CSV-Export anonymer Umfragen nur als Zusammenfassung.
--  * Veranstaltungen legen Admins (global/Rollen/Schulen) und Lehrkräfte (eigene Klasse/Schule) an.
--    Schüler:innen sehen nur Termine ihrer Klasse/Schule und melden sich selbst an. Meeting-Links (nur https)
--    nur für Angemeldete bzw. bei Terminen ohne Anmeldung für die Zielgruppe.
--  * Feedback zu App/Programmen/Modulen/Inhalten/Übungen ohne Namen (nur Rolle).
-- Alle Tabellen: RLS ohne Policies und ohne direkte Rechte – Zugriff nur über die Funktionen unten.

-- -----------------------------------------------------------------------------
-- Berechtigungen
-- -----------------------------------------------------------------------------
insert into public.permissions (key, description) values
  ('surveys.manage', 'Umfragen für alle bzw. eine Schule verwalten und auswerten'),
  ('events.manage', 'Veranstaltungen für alle bzw. eine Schule verwalten'),
  ('feedback.read', 'Feedback zu App und Inhalten lesen (ohne Namen)')
on conflict (key) do nothing;
insert into public.role_permissions (role_key, permission_key) values
  ('super_admin', 'surveys.manage'), ('super_admin', 'events.manage'), ('super_admin', 'feedback.read'),
  ('content_manager', 'surveys.manage'), ('content_manager', 'events.manage'), ('content_manager', 'feedback.read'),
  ('school_admin', 'surveys.manage'), ('school_admin', 'events.manage')
on conflict do nothing;

-- -----------------------------------------------------------------------------
-- Zielgruppen (gemeinsam für Umfragen und Veranstaltungen)
-- -----------------------------------------------------------------------------
-- Gehört eine Person zur Zielgruppe? Bereich global/Schule/Klasse + Rollen + aktives Konto + Demo-Trennung.
create function private.in_audience(p_scope text, p_school uuid, p_class uuid, p_audience text[], p_demo boolean,
                                    p_user uuid default auth.uid())
returns boolean language sql stable security definer set search_path = '' as $$
  select p_user is not null and private.account_active(p_user) and private.is_demo_user(p_user) = p_demo and (
    ('student' = any(p_audience) and private.has_role('student', p_user) and (
       p_scope = 'global'
       or (p_scope = 'school' and private.is_active_student_of_school(p_school, p_user))
       or (p_scope = 'class' and exists (
             select 1 from public.class_memberships cm join public.classes c on c.id = cm.class_id
              where cm.class_id = p_class and cm.student_id = p_user and cm.status = 'active'
                and c.archived_at is null))))
    or ('teacher' = any(p_audience) and private.has_role('teacher', p_user) and (
       p_scope = 'global'
       or (p_scope = 'school' and private.is_school_teacher(p_school, p_user))
       or (p_scope = 'class' and private.is_class_teacher(p_class, p_user))))
    or ('parent' = any(p_audience) and private.has_role('parent', p_user) and (
       p_scope = 'global'
       or exists (
            select 1 from public.parent_student_links l
              join public.profiles sp on sp.id = l.student_id and sp.access_disabled_at is null
              join public.class_memberships cm on cm.student_id = l.student_id and cm.status = 'active'
              join public.classes c on c.id = cm.class_id and c.archived_at is null
             where l.parent_id = p_user and l.status = 'active'
               and ((p_scope = 'school' and c.school_id = p_school) or (p_scope = 'class' and c.id = p_class)))))
    or ('private_participant' = any(p_audience) and p_scope = 'global'
        and private.has_role('private_participant', p_user))
  )
$$;

-- Erlaubte Rollen je Bereich: Klasse = Schüler:innen/Eltern, Schule = + Lehrkräfte, global = alle.
create function private.audience_fits(p_scope text, p_audience text[])
returns boolean language sql immutable set search_path = '' as $$
  select p_audience is not null and cardinality(p_audience) between 1 and 4
     and p_audience <@ case p_scope
       when 'class' then array['student', 'parent']
       when 'school' then array['student', 'teacher', 'parent']
       else array['student', 'teacher', 'parent', 'private_participant'] end
$$;

-- Darf die Person in diesem Bereich organisieren? p_kind = 'surveys' | 'events'.
-- Global: globales Recht. Schule: Recht für die Schule (auch Schuladministration); bei Veranstaltungen auch
-- Lehrkräfte der Schule. Klasse: Klassenlehrkraft oder Recht für die Schule der Klasse.
create function private.can_organize(p_kind text, p_scope text, p_school uuid, p_class uuid,
                                     p_user uuid default auth.uid())
returns boolean language sql stable security definer set search_path = '' as $$
  select p_user is not null and private.account_active(p_user) and case p_scope
    when 'global' then exists (
      select 1 from private.active_roles(p_user) r
        join public.role_permissions rp on rp.role_key = r.role_key
       where rp.permission_key = p_kind || '.manage' and r.school_id is null)
    when 'school' then private.has_permission(p_kind || '.manage', p_school, p_user)
      or (p_kind = 'events' and private.is_school_teacher(p_school, p_user))
    when 'class' then private.is_class_teacher(p_class, p_user)
      or private.has_permission(p_kind || '.manage', private.class_school(p_class), p_user)
    else false end
$$;

-- Bereich prüfen und vervollständigen (Schule der Klasse, Demo-Status passend zur handelnden Person).
create function private.resolve_scope(p_scope text, p_school uuid, p_class uuid)
returns uuid language plpgsql stable security definer set search_path = '' as $$
declare v_school uuid; v_demo boolean;
begin
  if p_scope = 'global' then
    if p_school is not null or p_class is not null then raise exception 'invalid scope' using errcode = '22023'; end if;
    return null;
  elsif p_scope = 'school' then
    if p_school is null or p_class is not null then raise exception 'invalid scope' using errcode = '22023'; end if;
    select s.is_demo into v_demo from public.schools s where s.id = p_school and s.archived_at is null;
    v_school := p_school;
  elsif p_scope = 'class' then
    if p_class is null then raise exception 'invalid scope' using errcode = '22023'; end if;
    select c.school_id, s.is_demo into v_school, v_demo
      from public.classes c join public.schools s on s.id = c.school_id
     where c.id = p_class and c.archived_at is null;
  else
    raise exception 'invalid scope' using errcode = '22023';
  end if;
  if v_school is null then raise exception 'not found' using errcode = 'P0002'; end if;
  if v_demo is distinct from private.is_demo_user() then
    raise exception 'demo separation' using errcode = '42501';
  end if;
  return v_school;
end;
$$;

-- -----------------------------------------------------------------------------
-- Umfragen
-- -----------------------------------------------------------------------------
create table public.surveys (
  id uuid primary key default gen_random_uuid(),
  created_by uuid references public.profiles (id) on delete set null,
  scope text not null check (scope in ('global', 'school', 'class')),
  school_id uuid references public.schools (id) on delete cascade,
  class_id uuid references public.classes (id) on delete cascade,
  audience text[] not null,
  is_anonymous boolean not null default true,
  title text not null check (char_length(title) between 1 and 160),
  description text check (char_length(description) <= 2000),
  status text not null default 'draft' check (status in ('draft', 'published', 'closed')),
  opens_at timestamptz,
  closes_at timestamptz,
  recurrence text not null default 'none' check (recurrence in ('none', 'weekly', 'monthly')),
  is_demo boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  check (private.audience_fits(scope, audience)),
  -- Schüler:innen nur anonym (freigegeben).
  check (not ('student' = any(audience)) or is_anonymous),
  check ((scope = 'global' and school_id is null and class_id is null)
      or (scope = 'school' and school_id is not null and class_id is null)
      or (scope = 'class' and school_id is not null and class_id is not null)),
  check (closes_at is null or opens_at is null or closes_at > opens_at)
);
create index surveys_school_idx on public.surveys (school_id);
create index surveys_class_idx on public.surveys (class_id);
create trigger surveys_updated_at before update on public.surveys
  for each row execute function private.set_updated_at();

create table public.survey_questions (
  id uuid primary key default gen_random_uuid(),
  survey_id uuid not null references public.surveys (id) on delete cascade,
  position integer not null check (position between 1 and 30),
  kind text not null check (kind in ('single_choice', 'multiple_choice', 'free_text', 'scale')),
  prompt text not null check (char_length(prompt) between 1 and 500),
  options jsonb not null default '[]'::jsonb check (jsonb_typeof(options) = 'array'),
  scale_min integer check (scale_min between 0 and 10),
  scale_max integer check (scale_max between 1 and 10),
  min_label text check (char_length(min_label) <= 60),
  max_label text check (char_length(max_label) <= 60),
  required boolean not null default true,
  unique (survey_id, position)
);

-- Teilnahme je Runde (ohne Zeitstempel). Bei anonymen Umfragen gibt es keine Verbindung zu den Antworten.
create table public.survey_participations (
  survey_id uuid not null references public.surveys (id) on delete cascade,
  round_start date not null,
  user_id uuid not null references public.profiles (id) on delete cascade,
  primary key (survey_id, round_start, user_id)
);

-- Antwortbogen: anonym ohne Person und ohne Datum; namentlich (nur Erwachsene) mit Person.
create table public.survey_responses (
  id uuid primary key default gen_random_uuid(),
  survey_id uuid not null references public.surveys (id) on delete cascade,
  round_start date not null,
  respondent_id uuid references public.profiles (id) on delete cascade,
  submitted_on date
);
create index survey_responses_round_idx on public.survey_responses (survey_id, round_start);

create table public.survey_answers (
  response_id uuid not null references public.survey_responses (id) on delete cascade,
  question_id uuid not null references public.survey_questions (id) on delete cascade,
  choice_ids text[],
  text_value text check (char_length(text_value) <= 2000),
  scale_value integer check (scale_value between 0 and 10),
  primary key (response_id, question_id)
);
create index survey_answers_question_idx on public.survey_answers (question_id);

-- Aktuelle Runde: einmalig, wöchentlich (Montag) oder monatlich – Zeitzone Europe/Vienna.
create function private.survey_round(p_recurrence text)
returns date language sql stable set search_path = '' as $$
  select case p_recurrence
    when 'weekly' then date_trunc('week', now() at time zone 'Europe/Vienna')::date
    when 'monthly' then date_trunc('month', now() at time zone 'Europe/Vienna')::date
    else date '2000-01-01' end
$$;

create function private.survey_open(p_survey public.surveys)
returns boolean language sql stable set search_path = '' as $$
  select p_survey.status = 'published'
     and (p_survey.opens_at is null or p_survey.opens_at <= now())
     and (p_survey.closes_at is null or p_survey.closes_at > now())
$$;

create function private.can_manage_survey(p_survey uuid, p_user uuid default auth.uid())
returns boolean language sql stable security definer set search_path = '' as $$
  select exists (
    select 1 from public.surveys s
     where s.id = p_survey and s.is_demo = private.is_demo_user(p_user)
       and private.account_active(p_user)
       and (
         (s.created_by = p_user and private.can_organize('surveys', s.scope, s.school_id, s.class_id, p_user))
         or (s.scope <> 'class' and private.can_organize('surveys', s.scope, s.school_id, s.class_id, p_user))
         or (s.scope = 'class' and private.has_permission('surveys.manage', s.school_id, p_user))
         or (s.scope <> 'global' and private.can_organize('surveys', 'global', null, null, p_user))
       ))
$$;

-- Fragen prüfen und (neu) anlegen. Format: [{kind, prompt, options:[{id,label}], scale_min, scale_max,
-- min_label, max_label, required}]
create function private.write_survey_questions(p_survey uuid, p_questions jsonb)
returns void language plpgsql volatile security definer set search_path = '' as $$
declare q jsonb; v_pos integer := 0; v_kind text; v_opts jsonb;
begin
  if p_questions is null or jsonb_typeof(p_questions) <> 'array'
     or jsonb_array_length(p_questions) not between 1 and 30 then
    raise exception 'invalid questions' using errcode = '22023';
  end if;
  delete from public.survey_questions where survey_id = p_survey;
  for q in select * from jsonb_array_elements(p_questions) loop
    v_pos := v_pos + 1;
    v_kind := q ->> 'kind';
    v_opts := coalesce(q -> 'options', '[]'::jsonb);
    if v_kind in ('single_choice', 'multiple_choice') then
      if jsonb_typeof(v_opts) <> 'array' or jsonb_array_length(v_opts) not between 2 and 12
         or exists (select 1 from jsonb_array_elements(v_opts) o
                     where coalesce(o ->> 'id', '') !~ '^[a-z0-9_-]{1,20}$'
                        or char_length(btrim(coalesce(o ->> 'label', ''))) not between 1 and 200)
         or (select count(distinct o ->> 'id') from jsonb_array_elements(v_opts) o) <> jsonb_array_length(v_opts) then
        raise exception 'invalid options' using errcode = '22023';
      end if;
    elsif v_kind = 'scale' then
      if (q ->> 'scale_min') is null or (q ->> 'scale_max') is null
         or (q ->> 'scale_min')::integer >= (q ->> 'scale_max')::integer then
        raise exception 'invalid scale' using errcode = '22023';
      end if;
      v_opts := '[]'::jsonb;
    elsif v_kind = 'free_text' then
      v_opts := '[]'::jsonb;
    else
      raise exception 'invalid kind' using errcode = '22023';
    end if;
    insert into public.survey_questions (survey_id, position, kind, prompt, options, scale_min, scale_max,
                                         min_label, max_label, required)
    values (p_survey, v_pos, v_kind, btrim(q ->> 'prompt'),
            (select coalesce(jsonb_agg(jsonb_build_object('id', o ->> 'id', 'label', btrim(o ->> 'label'))), '[]'::jsonb)
               from jsonb_array_elements(v_opts) o),
            case when v_kind = 'scale' then (q ->> 'scale_min')::integer end,
            case when v_kind = 'scale' then (q ->> 'scale_max')::integer end,
            case when v_kind = 'scale' then nullif(btrim(coalesce(q ->> 'min_label', '')), '') end,
            case when v_kind = 'scale' then nullif(btrim(coalesce(q ->> 'max_label', '')), '') end,
            coalesce((q ->> 'required')::boolean, true));
  end loop;
end;
$$;

-- Anlegen/Ändern. Neue Umfragen sind Entwürfe. Sobald Antworten vorliegen, sind Fragen, Zielgruppe,
-- Anonymität und Wiederholung fest (p_questions dann null übergeben).
create function public.save_survey(
  p_id uuid, p_scope text, p_school uuid, p_class uuid, p_audience text[], p_anonymous boolean,
  p_title text, p_description text, p_opens timestamptz, p_closes timestamptz, p_recurrence text,
  p_questions jsonb)
returns uuid language plpgsql volatile security definer set search_path = '' as $$
declare v_id uuid := p_id; v_school uuid; v_old public.surveys; v_has_answers boolean := false;
begin
  if auth.uid() is null or not private.account_active() then
    raise exception 'not allowed' using errcode = '42501';
  end if;
  if char_length(btrim(coalesce(p_title, ''))) not between 1 and 160
     or char_length(coalesce(p_description, '')) > 2000
     or coalesce(p_recurrence, '') not in ('none', 'weekly', 'monthly')
     or (p_opens is not null and p_closes is not null and p_closes <= p_opens) then
    raise exception 'invalid input' using errcode = '22023';
  end if;

  if v_id is null then
    v_school := private.resolve_scope(p_scope, p_school, p_class);
    -- Lehrkräfte legen Umfragen nur für eigene Klassen an (freigegeben).
    if not private.can_organize('surveys', p_scope, v_school, p_class) then
      raise exception 'not allowed' using errcode = '42501';
    end if;
    if not private.audience_fits(p_scope, p_audience)
       or ('student' = any(p_audience) and not coalesce(p_anonymous, true)) then
      raise exception 'invalid audience' using errcode = '22023';
    end if;
    if not private.hit_rate_limit('survey_create', auth.uid()::text, 30, 86400) then
      raise exception 'rate limited' using errcode = 'RS429';
    end if;
    insert into public.surveys (created_by, scope, school_id, class_id, audience, is_anonymous, title, description,
                                opens_at, closes_at, recurrence, is_demo)
    values (auth.uid(), p_scope, v_school, case when p_scope = 'class' then p_class end, p_audience,
            coalesce(p_anonymous, true), btrim(p_title), nullif(btrim(coalesce(p_description, '')), ''),
            p_opens, p_closes, p_recurrence, private.is_demo_user())
    returning id into v_id;
    perform private.write_survey_questions(v_id, p_questions);
    perform private.audit('surveys.created', 'surveys', v_id, v_school);
    return v_id;
  end if;

  if not private.can_manage_survey(v_id) then raise exception 'not allowed' using errcode = '42501'; end if;
  select * into v_old from public.surveys where id = v_id;
  v_has_answers := exists (select 1 from public.survey_responses r where r.survey_id = v_id);
  if v_has_answers and (p_questions is not null
       or p_audience is distinct from v_old.audience
       or coalesce(p_anonymous, v_old.is_anonymous) <> v_old.is_anonymous
       or p_recurrence <> v_old.recurrence) then
    raise exception 'survey has answers' using errcode = 'RS424';
  end if;
  if not v_has_answers then
    if not private.audience_fits(v_old.scope, p_audience)
       or ('student' = any(p_audience) and not coalesce(p_anonymous, true)) then
      raise exception 'invalid audience' using errcode = '22023';
    end if;
  end if;
  update public.surveys
     set title = btrim(p_title), description = nullif(btrim(coalesce(p_description, '')), ''),
         opens_at = p_opens, closes_at = p_closes, recurrence = p_recurrence,
         audience = coalesce(p_audience, audience), is_anonymous = coalesce(p_anonymous, is_anonymous)
   where id = v_id;
  if p_questions is not null then perform private.write_survey_questions(v_id, p_questions); end if;
  perform private.audit('surveys.updated', 'surveys', v_id, v_old.school_id);
  return v_id;
end;
$$;

create function public.set_survey_status(p_id uuid, p_status text)
returns void language plpgsql volatile security definer set search_path = '' as $$
declare v_school uuid;
begin
  if not private.can_manage_survey(p_id) then raise exception 'not allowed' using errcode = '42501'; end if;
  if p_status not in ('draft', 'published', 'closed') then raise exception 'invalid' using errcode = '22023'; end if;
  if p_status = 'draft' and exists (select 1 from public.survey_responses r where r.survey_id = p_id) then
    raise exception 'survey has answers' using errcode = 'RS424';
  end if;
  update public.surveys set status = p_status where id = p_id returning school_id into v_school;
  perform private.audit('surveys.status', 'surveys', p_id, v_school, jsonb_build_object('status', p_status));
end;
$$;

-- Löschen entfernt auch alle Antworten (Datensparsamkeit); protokolliert.
create function public.delete_survey(p_id uuid)
returns void language plpgsql volatile security definer set search_path = '' as $$
declare v_school uuid;
begin
  if not private.can_manage_survey(p_id) then raise exception 'not allowed' using errcode = '42501'; end if;
  delete from public.surveys where id = p_id returning school_id into v_school;
  perform private.audit('surveys.deleted', 'surveys', p_id, v_school);
end;
$$;

-- Offene Umfragen für mich (Zielgruppe, Zeitraum), mit „in dieser Runde beantwortet“.
create function public.my_surveys()
returns table (id uuid, title text, description text, is_anonymous boolean, recurrence text,
               closes_at timestamptz, answered boolean, question_count integer)
language sql stable security definer set search_path = '' as $$
  select s.id, s.title, s.description, s.is_anonymous, s.recurrence, s.closes_at,
         exists (select 1 from public.survey_participations p
                  where p.survey_id = s.id and p.user_id = auth.uid()
                    and p.round_start = private.survey_round(s.recurrence)),
         (select count(*)::integer from public.survey_questions q where q.survey_id = s.id)
    from public.surveys s
   where private.survey_open(s)
     and private.in_audience(s.scope, s.school_id, s.class_id, s.audience, s.is_demo)
   order by s.closes_at nulls last, s.created_at desc
   limit 100
$$;

-- Fragebogen (für Zielgruppe bei offener Umfrage, für Verwaltende auch als Vorschau).
create function public.survey_form(p_id uuid)
returns jsonb language plpgsql stable security definer set search_path = '' as $$
declare s public.surveys; v_manage boolean;
begin
  select * into s from public.surveys where id = p_id;
  if not found then raise exception 'not found' using errcode = 'P0002'; end if;
  v_manage := private.can_manage_survey(p_id);
  if not v_manage and not (private.survey_open(s)
       and private.in_audience(s.scope, s.school_id, s.class_id, s.audience, s.is_demo)) then
    raise exception 'not allowed' using errcode = '42501';
  end if;
  return jsonb_build_object(
    'id', s.id, 'title', s.title, 'description', s.description, 'is_anonymous', s.is_anonymous,
    'recurrence', s.recurrence, 'closes_at', s.closes_at, 'status', s.status, 'is_open', private.survey_open(s),
    'can_manage', v_manage,
    'answered', exists (select 1 from public.survey_participations p where p.survey_id = s.id
                         and p.user_id = auth.uid() and p.round_start = private.survey_round(s.recurrence)),
    'questions', coalesce((select jsonb_agg(jsonb_build_object(
        'id', q.id, 'kind', q.kind, 'prompt', q.prompt, 'options', q.options, 'scale_min', q.scale_min,
        'scale_max', q.scale_max, 'min_label', q.min_label, 'max_label', q.max_label, 'required', q.required)
        order by q.position) from public.survey_questions q where q.survey_id = s.id), '[]'::jsonb));
end;
$$;

-- Antworten abgeben: einmal je Runde. Format: {"<frage-id>": {"choices": [...]} | {"text": "…"} | {"scale": n}}
create function public.submit_survey(p_id uuid, p_answers jsonb)
returns void language plpgsql volatile security definer set search_path = '' as $$
declare s public.surveys; v_round date; v_response uuid; q public.survey_questions; a jsonb;
        v_choices text[]; v_text text; v_scale integer; v_valid text[];
begin
  select * into s from public.surveys where id = p_id;
  if not found or not private.survey_open(s)
     or not private.in_audience(s.scope, s.school_id, s.class_id, s.audience, s.is_demo) then
    raise exception 'not allowed' using errcode = '42501';
  end if;
  if p_answers is null or jsonb_typeof(p_answers) <> 'object' then
    raise exception 'invalid answers' using errcode = '22023';
  end if;
  v_round := private.survey_round(s.recurrence);
  if exists (select 1 from public.survey_participations p
              where p.survey_id = p_id and p.user_id = auth.uid() and p.round_start = v_round) then
    raise exception 'already answered' using errcode = 'RS410';
  end if;
  if not private.hit_rate_limit('survey_submit', auth.uid()::text, 30, 3600) then
    raise exception 'rate limited' using errcode = 'RS429';
  end if;
  -- Keine Antworten auf unbekannte Fragen.
  if exists (select 1 from jsonb_object_keys(p_answers) k
              where k !~ '^[0-9a-f-]{36}$'
                 or not exists (select 1 from public.survey_questions sq where sq.survey_id = p_id and sq.id::text = k)) then
    raise exception 'invalid answers' using errcode = '22023';
  end if;

  insert into public.survey_participations (survey_id, round_start, user_id) values (p_id, v_round, auth.uid());
  insert into public.survey_responses (survey_id, round_start, respondent_id, submitted_on)
  values (p_id, v_round,
          case when s.is_anonymous then null else auth.uid() end,
          case when s.is_anonymous then null else (now() at time zone 'Europe/Vienna')::date end)
  returning id into v_response;

  for q in select * from public.survey_questions where survey_id = p_id order by position loop
    a := p_answers -> q.id::text;
    v_choices := null; v_text := null; v_scale := null;
    if a is not null and jsonb_typeof(a) = 'object' then
      if q.kind in ('single_choice', 'multiple_choice') and jsonb_typeof(a -> 'choices') = 'array' then
        select array_agg(distinct x) into v_choices from jsonb_array_elements_text(a -> 'choices') x;
        select array_agg(o ->> 'id') into v_valid from jsonb_array_elements(q.options) o;
        if v_choices is not null and (not v_choices <@ v_valid
             or (q.kind = 'single_choice' and cardinality(v_choices) > 1)) then
          raise exception 'invalid answers' using errcode = '22023';
        end if;
      elsif q.kind = 'free_text' and jsonb_typeof(a -> 'text') = 'string' then
        v_text := nullif(btrim(a ->> 'text'), '');
        if char_length(v_text) > 2000 then raise exception 'invalid answers' using errcode = '22023'; end if;
      elsif q.kind = 'scale' and jsonb_typeof(a -> 'scale') = 'number' then
        v_scale := (a ->> 'scale')::integer;
        if v_scale not between q.scale_min and q.scale_max then
          raise exception 'invalid answers' using errcode = '22023';
        end if;
      end if;
    end if;
    if v_choices is null and v_text is null and v_scale is null then
      if q.required then raise exception 'answer required' using errcode = '22023'; end if;
      continue;
    end if;
    insert into public.survey_answers (response_id, question_id, choice_ids, text_value, scale_value)
    values (v_response, q.id, v_choices, v_text, v_scale);
  end loop;
end;
$$;

-- Umfragen, die ich verwalten darf (mit Antwortzahl der aktuellen Runde).
create function public.managed_surveys()
returns table (id uuid, title text, scope text, school_name text, class_name text, audience text[],
               is_anonymous boolean, status text, recurrence text, opens_at timestamptz, closes_at timestamptz,
               responses_current integer, responses_total integer, is_mine boolean, created_at timestamptz)
language sql stable security definer set search_path = '' as $$
  select s.id, s.title, s.scope, sc.name, c.name, s.audience, s.is_anonymous, s.status, s.recurrence,
         s.opens_at, s.closes_at,
         (select count(*)::integer from public.survey_responses r
           where r.survey_id = s.id and r.round_start = private.survey_round(s.recurrence)),
         (select count(*)::integer from public.survey_responses r where r.survey_id = s.id),
         s.created_by = auth.uid(), s.created_at
    from public.surveys s
    left join public.schools sc on sc.id = s.school_id
    left join public.classes c on c.id = s.class_id
   where private.can_manage_survey(s.id)
   order by s.created_at desc
   limit 300
$$;

-- Auswertung einer Runde. Anonym: erst ab 5 Antworten, Freitext ab 10 (zufällige Reihenfolge, ohne Datum).
-- Namentlich (nur Erwachsene): Freitext mit Namen.
create function public.survey_results(p_id uuid, p_round date default null)
returns jsonb language plpgsql stable security definer set search_path = '' as $$
declare s public.surveys; v_round date; v_n integer; v_hidden boolean; v_text_ok boolean;
begin
  if not private.can_manage_survey(p_id) then raise exception 'not allowed' using errcode = '42501'; end if;
  select * into s from public.surveys where id = p_id;
  v_round := coalesce(p_round,
    (select max(r.round_start) from public.survey_responses r where r.survey_id = p_id),
    private.survey_round(s.recurrence));
  select count(*) into v_n from public.survey_responses r where r.survey_id = p_id and r.round_start = v_round;
  v_hidden := s.is_anonymous and v_n < 5;
  v_text_ok := not s.is_anonymous or v_n >= 10;
  return jsonb_build_object(
    'id', s.id, 'title', s.title, 'is_anonymous', s.is_anonymous, 'recurrence', s.recurrence,
    'round', v_round, 'responses', v_n, 'hidden', v_hidden, 'text_hidden', not v_text_ok,
    'min_responses', 5, 'min_text_responses', 10,
    'rounds', coalesce((select jsonb_agg(x.round_start order by x.round_start desc)
                          from (select distinct r.round_start from public.survey_responses r
                                 where r.survey_id = p_id) x), '[]'::jsonb),
    'questions', case when v_hidden then '[]'::jsonb else coalesce((
      select jsonb_agg(jsonb_build_object(
        'id', q.id, 'kind', q.kind, 'prompt', q.prompt, 'options', q.options,
        'scale_min', q.scale_min, 'scale_max', q.scale_max, 'min_label', q.min_label, 'max_label', q.max_label,
        'answered', (select count(*) from public.survey_answers a join public.survey_responses r on r.id = a.response_id
                      where a.question_id = q.id and r.round_start = v_round),
        'counts', case when q.kind in ('single_choice', 'multiple_choice') then (
            select coalesce(jsonb_object_agg(o ->> 'id', (
                     select count(*) from public.survey_answers a join public.survey_responses r on r.id = a.response_id
                      where a.question_id = q.id and r.round_start = v_round and (o ->> 'id') = any(a.choice_ids))),
                   '{}'::jsonb)
              from jsonb_array_elements(q.options) o)
          when q.kind = 'scale' then (
            select coalesce(jsonb_object_agg(v::text, (
                     select count(*) from public.survey_answers a join public.survey_responses r on r.id = a.response_id
                      where a.question_id = q.id and r.round_start = v_round and a.scale_value = v)), '{}'::jsonb)
              from generate_series(q.scale_min, q.scale_max) v) end,
        'average', case when q.kind = 'scale' then (
            select round(avg(a.scale_value)::numeric, 2) from public.survey_answers a
              join public.survey_responses r on r.id = a.response_id
             where a.question_id = q.id and r.round_start = v_round) end,
        'texts', case when q.kind = 'free_text' and v_text_ok then (
            select coalesce(jsonb_agg(jsonb_build_object(
                     'text', a.text_value,
                     'name', case when not s.is_anonymous then
                       (select coalesce(p.display_name, p.username) from public.profiles p where p.id = r.respondent_id) end)
                     order by md5(a.response_id::text || q.id::text)), '[]'::jsonb)
              from public.survey_answers a join public.survey_responses r on r.id = a.response_id
             where a.question_id = q.id and r.round_start = v_round and a.text_value is not null) end)
        order by q.position)
      from public.survey_questions q where q.survey_id = p_id), '[]'::jsonb) end);
end;
$$;

-- Vollständiger Export nur für namentliche Umfragen (Erwachsene); anonyme Umfragen nur als Zusammenfassung.
create function public.survey_export(p_id uuid, p_round date)
returns table (respondent text, submitted_on date, question_position integer, question text, answer text)
language plpgsql stable security definer set search_path = '' as $$
begin
  if not private.can_manage_survey(p_id) then raise exception 'not allowed' using errcode = '42501'; end if;
  if (select s.is_anonymous from public.surveys s where s.id = p_id) then
    raise exception 'anonymous survey' using errcode = '42501';
  end if;
  perform private.audit('surveys.exported', 'surveys', p_id);
  return query
    select coalesce(p.display_name, p.username), r.submitted_on, q.position, q.prompt,
           coalesce(a.text_value, a.scale_value::text,
                    (select string_agg(o ->> 'label', '; ' order by o ->> 'label') from jsonb_array_elements(q.options) o
                      where (o ->> 'id') = any(a.choice_ids)))
      from public.survey_responses r
      join public.survey_answers a on a.response_id = r.id
      join public.survey_questions q on q.id = a.question_id
      left join public.profiles p on p.id = r.respondent_id
     where r.survey_id = p_id and r.round_start = p_round
     order by 1, q.position;
end;
$$;

-- Organisationsrahmen für Formulare: wo darf ich Umfragen/Veranstaltungen anlegen?
create function public.my_organizer_scopes(p_kind text)
returns jsonb language plpgsql stable security definer set search_path = '' as $$
begin
  if p_kind not in ('surveys', 'events') then raise exception 'invalid' using errcode = '22023'; end if;
  return jsonb_build_object(
    'global', private.can_organize(p_kind, 'global', null, null),
    'schools', coalesce((select jsonb_agg(jsonb_build_object('id', s.id, 'name', s.name) order by s.name)
                           from public.schools s
                          where s.archived_at is null and s.is_demo = private.is_demo_user()
                            and private.can_organize(p_kind, 'school', s.id, null)), '[]'::jsonb),
    'classes', coalesce((select jsonb_agg(jsonb_build_object('id', c.id, 'name', c.name, 'school', s.name)
                                          order by s.name, c.name)
                           from public.classes c join public.schools s on s.id = c.school_id
                          where c.archived_at is null and s.archived_at is null and s.is_demo = private.is_demo_user()
                            and private.can_organize(p_kind, 'class', s.id, c.id)), '[]'::jsonb));
end;
$$;

-- -----------------------------------------------------------------------------
-- Feedback (ohne Namen)
-- -----------------------------------------------------------------------------
create table public.feedback (
  id uuid primary key default gen_random_uuid(),
  target_type text not null check (target_type in ('app', 'program', 'module', 'content', 'exercise')),
  target_id uuid,
  kind text not null default 'feedback' check (kind in ('feedback', 'suggestion')),
  rating smallint check (rating between 1 and 5),
  body text check (char_length(body) <= 2000),
  author_role text not null check (author_role in ('student', 'teacher', 'parent', 'private_participant', 'admin')),
  status text not null default 'new' check (status in ('new', 'read', 'done')),
  is_demo boolean not null default false,
  created_on date not null default ((now() at time zone 'Europe/Vienna')::date),
  check ((target_type = 'app') = (target_id is null)),
  check (rating is not null or char_length(btrim(coalesce(body, ''))) > 0)
);
create index feedback_target_idx on public.feedback (target_type, target_id);
create index feedback_status_idx on public.feedback (status, created_on desc);

create function public.submit_feedback(p_target_type text, p_target_id uuid, p_kind text, p_rating integer,
                                       p_body text)
returns void language plpgsql volatile security definer set search_path = '' as $$
declare v_role text; v_ok boolean;
begin
  if auth.uid() is null or not private.account_active() then
    raise exception 'not allowed' using errcode = '42501';
  end if;
  if coalesce(p_kind, '') not in ('feedback', 'suggestion')
     or (p_rating is not null and p_rating not between 1 and 5)
     or char_length(coalesce(p_body, '')) > 2000
     or (p_rating is null and char_length(btrim(coalesce(p_body, ''))) = 0)
     or (p_target_type = 'app') <> (p_target_id is null) then
    raise exception 'invalid input' using errcode = '22023';
  end if;
  v_ok := case p_target_type
    when 'app' then true
    when 'program' then private.can_preview_program(p_target_id)
      or exists (select 1 from public.modules m where m.program_id = p_target_id and private.can_view_module(m.id))
    when 'module' then private.can_view_module(p_target_id)
    when 'content' then private.can_view_content(p_target_id)
    when 'exercise' then exists (select 1 from public.exercises e
                                  where e.id = p_target_id and private.can_view_content(e.content_id))
    else false end;
  if not coalesce(v_ok, false) then raise exception 'not allowed' using errcode = '42501'; end if;
  if not private.hit_rate_limit('feedback', auth.uid()::text, 10, 3600) then
    raise exception 'rate limited' using errcode = 'RS429';
  end if;
  -- Nur die Rolle wird gespeichert, keine Person.
  v_role := case
    when private.has_role('student') then 'student'
    when private.has_role('teacher') then 'teacher'
    when private.has_role('parent') then 'parent'
    when private.has_role('private_participant') then 'private_participant'
    else 'admin' end;
  insert into public.feedback (target_type, target_id, kind, rating, body, author_role, is_demo)
  values (p_target_type, p_target_id, p_kind, p_rating, nullif(btrim(coalesce(p_body, '')), ''), v_role,
          private.is_demo_user());
end;
$$;

create function public.feedback_inbox(p_status text default null, p_target_type text default null,
                                      p_locale text default 'de')
returns table (id uuid, target_type text, target_id uuid, target_title text, program_title text, kind text,
               rating smallint, body text, author_role text, status text, is_demo boolean, created_on date)
language plpgsql stable security definer set search_path = '' as $$
begin
  if not private.has_permission('feedback.read') then raise exception 'not allowed' using errcode = '42501'; end if;
  return query
    select f.id, f.target_type, f.target_id,
      case f.target_type
        when 'program' then (select coalesce(t.title, '') from public.program_translations t
                              where t.program_id = f.target_id order by (t.locale = p_locale) desc limit 1)
        when 'module' then (select t.title from public.module_translations t
                             where t.module_id = f.target_id order by (t.locale = p_locale) desc limit 1)
        when 'content' then (select t.title from public.content_translations t
                              where t.content_id = f.target_id order by (t.locale = p_locale) desc limit 1)
        when 'exercise' then (select t.title from public.exercises e
                                join public.content_translations t on t.content_id = e.content_id
                               where e.id = f.target_id order by (t.locale = p_locale) desc limit 1)
      end,
      (select t.title from public.program_translations t
        where t.program_id = case f.target_type
          when 'program' then f.target_id
          when 'module' then (select m.program_id from public.modules m where m.id = f.target_id)
          when 'content' then (select m.program_id from public.module_contents c join public.modules m on m.id = c.module_id
                                where c.id = f.target_id)
          when 'exercise' then (select m.program_id from public.exercises e
                                  join public.module_contents c on c.id = e.content_id
                                  join public.modules m on m.id = c.module_id where e.id = f.target_id) end
        order by (t.locale = p_locale) desc limit 1),
      f.kind, f.rating, f.body, f.author_role, f.status, f.is_demo, f.created_on
    from public.feedback f
   where (p_status is null or f.status = p_status)
     and (p_target_type is null or f.target_type = p_target_type)
   order by f.created_on desc, f.id
   limit 500;
end;
$$;

create function public.set_feedback_status(p_id uuid, p_status text)
returns void language plpgsql volatile security definer set search_path = '' as $$
begin
  if not private.has_permission('feedback.read') then raise exception 'not allowed' using errcode = '42501'; end if;
  if p_status not in ('new', 'read', 'done') then raise exception 'invalid' using errcode = '22023'; end if;
  update public.feedback set status = p_status where id = p_id;
  if not found then raise exception 'not found' using errcode = 'P0002'; end if;
end;
$$;

-- -----------------------------------------------------------------------------
-- Veranstaltungen
-- -----------------------------------------------------------------------------
create table public.events (
  id uuid primary key default gen_random_uuid(),
  created_by uuid references public.profiles (id) on delete set null,
  scope text not null check (scope in ('global', 'school', 'class')),
  school_id uuid references public.schools (id) on delete cascade,
  class_id uuid references public.classes (id) on delete cascade,
  audience text[] not null,
  category text not null check (category in ('workshop', 'seminar', 'online_meeting', 'school_of_joy',
                                             'teacher_training', 'parent_event', 'school_project')),
  title text not null check (char_length(title) between 1 and 160),
  description text check (char_length(description) <= 4000),
  location text check (char_length(location) <= 200),
  meeting_url text check (meeting_url ~ '^https://[^\s"<>]+$' and char_length(meeting_url) <= 500),
  starts_at timestamptz not null,
  ends_at timestamptz not null,
  registration text not null default 'open' check (registration in ('none', 'open')),
  capacity integer check (capacity between 1 and 10000),
  registration_closes_at timestamptz,
  status text not null default 'draft' check (status in ('draft', 'published', 'cancelled')),
  is_demo boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  check (private.audience_fits(scope, audience)),
  check ((scope = 'global' and school_id is null and class_id is null)
      or (scope = 'school' and school_id is not null and class_id is null)
      or (scope = 'class' and school_id is not null and class_id is not null)),
  check (ends_at > starts_at and ends_at <= starts_at + interval '14 days')
);
create index events_starts_idx on public.events (starts_at);
create index events_school_idx on public.events (school_id);
create trigger events_updated_at before update on public.events
  for each row execute function private.set_updated_at();

create table public.event_registrations (
  event_id uuid not null references public.events (id) on delete cascade,
  user_id uuid not null references public.profiles (id) on delete cascade,
  status text not null default 'registered' check (status in ('registered', 'cancelled')),
  remind_minutes integer check (remind_minutes in (60, 1440)),
  created_at timestamptz not null default now(),
  primary key (event_id, user_id)
);
create index event_registrations_user_idx on public.event_registrations (user_id);

create function private.can_manage_event(p_event uuid, p_user uuid default auth.uid())
returns boolean language sql stable security definer set search_path = '' as $$
  select exists (
    select 1 from public.events e
     where e.id = p_event and e.is_demo = private.is_demo_user(p_user) and private.account_active(p_user)
       and (
         (e.created_by = p_user and private.can_organize('events', e.scope, e.school_id, e.class_id, p_user))
         or (e.scope <> 'class' and e.scope <> 'school' and private.can_organize('events', 'global', null, null, p_user))
         or (e.scope <> 'global' and private.has_permission('events.manage', e.school_id, p_user))
       ))
$$;

create function private.event_visible(p_event public.events, p_user uuid default auth.uid())
returns boolean language sql stable security definer set search_path = '' as $$
  select p_event.status in ('published', 'cancelled')
     and private.in_audience(p_event.scope, p_event.school_id, p_event.class_id, p_event.audience, p_event.is_demo, p_user)
$$;

create function public.save_event(
  p_id uuid, p_scope text, p_school uuid, p_class uuid, p_audience text[], p_category text, p_title text,
  p_description text, p_location text, p_meeting_url text, p_starts timestamptz, p_ends timestamptz,
  p_registration text, p_capacity integer, p_registration_closes timestamptz)
returns uuid language plpgsql volatile security definer set search_path = '' as $$
declare v_id uuid := p_id; v_school uuid; v_old public.events;
begin
  if auth.uid() is null or not private.account_active() then
    raise exception 'not allowed' using errcode = '42501';
  end if;
  if char_length(btrim(coalesce(p_title, ''))) not between 1 and 160
     or char_length(coalesce(p_description, '')) > 4000
     or char_length(coalesce(p_location, '')) > 200
     or (nullif(btrim(coalesce(p_meeting_url, '')), '') is not null
         and (btrim(p_meeting_url) !~ '^https://[^\s"<>]+$' or char_length(btrim(p_meeting_url)) > 500))
     or p_starts is null or p_ends is null or p_ends <= p_starts or p_ends > p_starts + interval '14 days'
     or coalesce(p_registration, '') not in ('none', 'open')
     or (p_capacity is not null and p_capacity not between 1 and 10000)
     or (p_registration_closes is not null and p_registration_closes > p_ends) then
    raise exception 'invalid input' using errcode = '22023';
  end if;

  if v_id is null then
    v_school := private.resolve_scope(p_scope, p_school, p_class);
    if not private.can_organize('events', p_scope, v_school, p_class) then
      raise exception 'not allowed' using errcode = '42501';
    end if;
    if not private.audience_fits(p_scope, p_audience) then
      raise exception 'invalid audience' using errcode = '22023';
    end if;
    if not private.hit_rate_limit('event_create', auth.uid()::text, 50, 86400) then
      raise exception 'rate limited' using errcode = 'RS429';
    end if;
    insert into public.events (created_by, scope, school_id, class_id, audience, category, title, description,
                               location, meeting_url, starts_at, ends_at, registration, capacity,
                               registration_closes_at, is_demo)
    values (auth.uid(), p_scope, v_school, case when p_scope = 'class' then p_class end, p_audience, p_category,
            btrim(p_title), nullif(btrim(coalesce(p_description, '')), ''), nullif(btrim(coalesce(p_location, '')), ''),
            nullif(btrim(coalesce(p_meeting_url, '')), ''), p_starts, p_ends, p_registration, p_capacity,
            p_registration_closes, private.is_demo_user())
    returning id into v_id;
    perform private.audit('events.created', 'events', v_id, v_school);
    return v_id;
  end if;

  if not private.can_manage_event(v_id) then raise exception 'not allowed' using errcode = '42501'; end if;
  select * into v_old from public.events where id = v_id;
  if not private.audience_fits(v_old.scope, p_audience) then
    raise exception 'invalid audience' using errcode = '22023';
  end if;
  update public.events
     set audience = p_audience, category = p_category, title = btrim(p_title),
         description = nullif(btrim(coalesce(p_description, '')), ''),
         location = nullif(btrim(coalesce(p_location, '')), ''),
         meeting_url = nullif(btrim(coalesce(p_meeting_url, '')), ''),
         starts_at = p_starts, ends_at = p_ends, registration = p_registration, capacity = p_capacity,
         registration_closes_at = p_registration_closes
   where id = v_id;
  perform private.audit('events.updated', 'events', v_id, v_old.school_id);
  return v_id;
end;
$$;

create function public.set_event_status(p_id uuid, p_status text)
returns void language plpgsql volatile security definer set search_path = '' as $$
declare v_school uuid;
begin
  if not private.can_manage_event(p_id) then raise exception 'not allowed' using errcode = '42501'; end if;
  if p_status not in ('draft', 'published', 'cancelled') then raise exception 'invalid' using errcode = '22023'; end if;
  if p_status = 'draft' and exists (select 1 from public.event_registrations r
                                      where r.event_id = p_id and r.status = 'registered') then
    raise exception 'has registrations' using errcode = 'RS424';
  end if;
  update public.events set status = p_status where id = p_id returning school_id into v_school;
  perform private.audit('events.status', 'events', p_id, v_school, jsonb_build_object('status', p_status));
end;
$$;

-- Löschen nur ohne aktive Anmeldungen (sonst absagen).
create function public.delete_event(p_id uuid)
returns void language plpgsql volatile security definer set search_path = '' as $$
declare v_school uuid;
begin
  if not private.can_manage_event(p_id) then raise exception 'not allowed' using errcode = '42501'; end if;
  if exists (select 1 from public.event_registrations r where r.event_id = p_id and r.status = 'registered')
     and (select e.status from public.events e where e.id = p_id) <> 'cancelled' then
    raise exception 'has registrations' using errcode = 'RS424';
  end if;
  delete from public.events where id = p_id returning school_id into v_school;
  perform private.audit('events.deleted', 'events', p_id, v_school);
end;
$$;

-- Termine im Zeitraum: sichtbar für die Zielgruppe (veröffentlicht/abgesagt) oder verwaltbar (auch Entwürfe).
-- Meeting-Link nur für Angemeldete, Verwaltende oder bei Terminen ohne Anmeldung.
create function public.event_calendar(p_from timestamptz, p_to timestamptz)
returns table (id uuid, title text, category text, scope text, school_name text, class_name text,
               starts_at timestamptz, ends_at timestamptz, location text, meeting_url text, status text,
               registration text, capacity integer, registered_count integer, is_registered boolean,
               can_manage boolean)
language plpgsql stable security definer set search_path = '' as $$
begin
  if p_from is null or p_to is null or p_to <= p_from or p_to > p_from + interval '400 days' then
    raise exception 'invalid range' using errcode = '22023';
  end if;
  return query
    select e.id, e.title, e.category, e.scope, sc.name, c.name, e.starts_at, e.ends_at, e.location,
           case when m.manage or reg.status = 'registered' or (e.registration = 'none' and e.status = 'published')
                then e.meeting_url end,
           e.status, e.registration, e.capacity,
           (select count(*)::integer from public.event_registrations r where r.event_id = e.id and r.status = 'registered'),
           coalesce(reg.status = 'registered', false), m.manage
      from public.events e
      left join public.schools sc on sc.id = e.school_id
      left join public.classes c on c.id = e.class_id
      left join public.event_registrations reg on reg.event_id = e.id and reg.user_id = auth.uid()
      cross join lateral (select private.can_manage_event(e.id) as manage) m
     where e.starts_at < p_to and e.ends_at > p_from
       and (m.manage or private.event_visible(e))
     order by e.starts_at
     limit 500;
end;
$$;

create function public.event_detail(p_id uuid)
returns jsonb language plpgsql stable security definer set search_path = '' as $$
declare e public.events; v_manage boolean; v_reg public.event_registrations; v_count integer;
begin
  select * into e from public.events where id = p_id;
  if not found then raise exception 'not found' using errcode = 'P0002'; end if;
  v_manage := private.can_manage_event(p_id);
  if not v_manage and not private.event_visible(e) then raise exception 'not allowed' using errcode = '42501'; end if;
  select * into v_reg from public.event_registrations r where r.event_id = p_id and r.user_id = auth.uid();
  select count(*) into v_count from public.event_registrations r where r.event_id = p_id and r.status = 'registered';
  return jsonb_build_object(
    'id', e.id, 'title', e.title, 'description', e.description, 'category', e.category, 'scope', e.scope,
    'school_id', e.school_id, 'class_id', e.class_id, 'audience', e.audience,
    'school_name', (select s.name from public.schools s where s.id = e.school_id),
    'class_name', (select c.name from public.classes c where c.id = e.class_id),
    'location', e.location,
    'meeting_url', case when v_manage or v_reg.status = 'registered'
                             or (e.registration = 'none' and e.status = 'published') then e.meeting_url end,
    'has_meeting_url', e.meeting_url is not null,
    'starts_at', e.starts_at, 'ends_at', e.ends_at, 'registration', e.registration, 'capacity', e.capacity,
    'registration_closes_at', e.registration_closes_at, 'status', e.status, 'registered_count', v_count,
    'is_registered', coalesce(v_reg.status = 'registered', false), 'remind_minutes', v_reg.remind_minutes,
    'can_register', not v_manage and e.status = 'published' and e.registration = 'open'
                    and private.event_visible(e) and e.starts_at > now()
                    and (e.registration_closes_at is null or e.registration_closes_at > now())
                    and (e.capacity is null or v_count < e.capacity or v_reg.status = 'registered'),
    'can_manage', v_manage, 'is_demo', e.is_demo);
end;
$$;

create function public.register_event(p_id uuid, p_remind integer default null)
returns void language plpgsql volatile security definer set search_path = '' as $$
declare e public.events; v_count integer;
begin
  select * into e from public.events where id = p_id for update;
  if not found or not private.event_visible(e) or e.status <> 'published' or e.registration <> 'open' then
    raise exception 'not allowed' using errcode = '42501';
  end if;
  if p_remind is not null and p_remind not in (60, 1440) then raise exception 'invalid' using errcode = '22023'; end if;
  if e.starts_at <= now() or (e.registration_closes_at is not null and e.registration_closes_at <= now()) then
    raise exception 'registration closed' using errcode = 'RS423';
  end if;
  if not private.hit_rate_limit('event_register', auth.uid()::text, 30, 3600) then
    raise exception 'rate limited' using errcode = 'RS429';
  end if;
  select count(*) into v_count from public.event_registrations r
   where r.event_id = p_id and r.status = 'registered' and r.user_id <> auth.uid();
  if e.capacity is not null and v_count >= e.capacity then
    raise exception 'event full' using errcode = 'RS409';
  end if;
  insert into public.event_registrations (event_id, user_id, status, remind_minutes)
  values (p_id, auth.uid(), 'registered', p_remind)
  on conflict (event_id, user_id) do update set status = 'registered', remind_minutes = excluded.remind_minutes;
end;
$$;

create function public.cancel_event_registration(p_id uuid)
returns void language plpgsql volatile security definer set search_path = '' as $$
begin
  update public.event_registrations set status = 'cancelled'
   where event_id = p_id and user_id = auth.uid() and status = 'registered';
  if not found then raise exception 'not found' using errcode = 'P0002'; end if;
end;
$$;

create function public.set_event_reminder(p_id uuid, p_remind integer)
returns void language plpgsql volatile security definer set search_path = '' as $$
begin
  if p_remind is not null and p_remind not in (60, 1440) then raise exception 'invalid' using errcode = '22023'; end if;
  update public.event_registrations set remind_minutes = p_remind
   where event_id = p_id and user_id = auth.uid() and status = 'registered';
  if not found then raise exception 'not found' using errcode = 'P0002'; end if;
end;
$$;

-- Teilnehmende: nur für Verwaltende (Anzeigename, Rolle, angemeldet am). Teilnehmende sehen einander nicht.
create function public.event_participants(p_id uuid)
returns table (name text, role text, registered_at timestamptz)
language plpgsql stable security definer set search_path = '' as $$
begin
  if not private.can_manage_event(p_id) then raise exception 'not allowed' using errcode = '42501'; end if;
  return query
    select coalesce(p.display_name, p.username),
           case when p.account_kind = 'student' then 'student'
                when private.has_role('teacher', p.id) then 'teacher'
                when private.has_role('parent', p.id) then 'parent'
                when private.has_role('private_participant', p.id) then 'private_participant'
                else 'admin' end,
           r.created_at
      from public.event_registrations r join public.profiles p on p.id = r.user_id
     where r.event_id = p_id and r.status = 'registered'
     order by 1;
end;
$$;

-- Erinnerungen in der App: angemeldete Termine im gewählten Zeitfenster vor Beginn (E-Mail/Push ab Phase 10).
create function public.my_event_reminders()
returns table (id uuid, title text, starts_at timestamptz, status text)
language sql stable security definer set search_path = '' as $$
  select e.id, e.title, e.starts_at, e.status
    from public.event_registrations r join public.events e on e.id = r.event_id
   where r.user_id = auth.uid() and r.status = 'registered' and r.remind_minutes is not null
     and e.status in ('published', 'cancelled') and e.starts_at > now()
     and now() >= e.starts_at - make_interval(mins => r.remind_minutes)
     and private.in_audience(e.scope, e.school_id, e.class_id, e.audience, e.is_demo)
   order by e.starts_at
   limit 20
$$;

-- Meine angemeldeten Termine (für Kalenderexport und Übersicht).
create function public.my_registered_events(p_from timestamptz default now() - interval '1 day')
returns table (id uuid, title text, description text, location text, meeting_url text, starts_at timestamptz,
               ends_at timestamptz, status text, updated_at timestamptz)
language sql stable security definer set search_path = '' as $$
  select e.id, e.title, e.description, e.location, e.meeting_url, e.starts_at, e.ends_at, e.status, e.updated_at
    from public.event_registrations r join public.events e on e.id = r.event_id
   where r.user_id = auth.uid() and r.status = 'registered' and e.ends_at >= p_from
     and e.status in ('published', 'cancelled')
     and private.in_audience(e.scope, e.school_id, e.class_id, e.audience, e.is_demo)
   order by e.starts_at
   limit 200
$$;

-- -----------------------------------------------------------------------------
-- RLS und Rechte: keine direkten Tabellenrechte
-- -----------------------------------------------------------------------------
alter table public.surveys enable row level security;
alter table public.survey_questions enable row level security;
alter table public.survey_participations enable row level security;
alter table public.survey_responses enable row level security;
alter table public.survey_answers enable row level security;
alter table public.feedback enable row level security;
alter table public.events enable row level security;
alter table public.event_registrations enable row level security;
revoke all on table public.surveys, public.survey_questions, public.survey_participations, public.survey_responses,
  public.survey_answers, public.feedback, public.events, public.event_registrations
  from public, anon, authenticated;

do $$
declare r record;
begin
  for r in
    select p.oid::regprocedure as sig from pg_proc p join pg_namespace n on n.oid = p.pronamespace
     where n.nspname = 'private' and p.proname in (
       'in_audience', 'audience_fits', 'can_organize', 'resolve_scope', 'survey_round', 'survey_open',
       'can_manage_survey', 'write_survey_questions', 'can_manage_event', 'event_visible')
  loop
    execute format('revoke all on function %s from public, anon, authenticated', r.sig);
  end loop;
  for r in
    select p.oid::regprocedure as sig from pg_proc p join pg_namespace n on n.oid = p.pronamespace
     where n.nspname = 'public' and p.proname in (
       'save_survey', 'set_survey_status', 'delete_survey', 'my_surveys', 'survey_form', 'submit_survey',
       'managed_surveys', 'survey_results', 'survey_export', 'my_organizer_scopes', 'submit_feedback',
       'feedback_inbox', 'set_feedback_status', 'save_event', 'set_event_status', 'delete_event',
       'event_calendar', 'event_detail', 'register_event', 'cancel_event_registration', 'set_event_reminder',
       'event_participants', 'my_event_reminders', 'my_registered_events')
  loop
    execute format('revoke all on function %s from public, anon', r.sig);
    execute format('grant execute on function %s to authenticated, service_role', r.sig);
  end loop;
end;
$$;
