-- =============================================================================
-- RESO – Migration 8: Projektbereich (Phase 7a)
-- Projekte für Klassen und Schulen: Projektgruppen, Mitglieder, Meilensteine,
-- Aufgaben, Materialien (Text/Links), Austausch, Ergebnisse/Präsentationen,
-- Projektideen von Schüler:innen, Partnerschulen mit Freigabe beider Schulen.
--
-- Grundsätze (freigegeben 2026-12-13)
-- * Projekte legen Lehrkräfte an; Schüler:innen können Ideen vorschlagen.
-- * Schulübergreifend nur nach Zustimmung der Schuladministration BEIDER Schulen.
--   Teilnehmende sehen voneinander nur Anzeigename und Schule; Kommentare von
--   Schüler:innen in schulübergreifenden Projekten sind vorab moderiert.
--   Es entstehen keine Nachrichtenwege zwischen Schulen.
-- * Ergebnisse sind zunächst nur für Projektmitglieder sichtbar; die Lehrkraft
--   kann sie für Klasse oder Schule freigeben (ohne Personennamen). Keine Noten,
--   keine Rangfolgen.
-- * Punkte nur für erledigte eigene Aufgaben und einmalig für ein abgeschlossenes
--   Projekt; unveränderliche Ereignisse, keine Abzüge.
-- * Alle Tabellen mit RLS, ohne direkte Lese-/Schreibrechte; Zugriff nur über
--   geprüfte Funktionen (Namen von Teilnehmenden anderer Schulen sollen nicht
--   über Profile abfragbar werden).
-- =============================================================================

-- -----------------------------------------------------------------------------
-- Tabellen
-- -----------------------------------------------------------------------------
create table public.projects (
  id uuid primary key default gen_random_uuid(),
  school_id uuid not null references public.schools (id) on delete cascade,
  class_id uuid references public.classes (id) on delete set null,
  title text not null check (char_length(btrim(title)) between 3 and 120),
  description text check (char_length(description) <= 4000),
  goals text check (char_length(goals) <= 2000),
  theme text not null default 'other' check (theme in (
    'community', 'appreciation', 'sustainability', 'generations', 'creativity', 'joy', 'teamwork', 'social', 'other')),
  status text not null default 'planning' check (status in ('planning', 'active', 'completed', 'archived')),
  starts_on date,
  ends_on date,
  is_demo boolean not null default false,
  created_by uuid references public.profiles (id) on delete set null,
  completed_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint project_dates check (ends_on is null or starts_on is null or ends_on >= starts_on)
);
create index projects_school_idx on public.projects (school_id);
create index projects_class_idx on public.projects (class_id);
create trigger projects_updated_at before update on public.projects
  for each row execute function private.set_updated_at();

create table public.project_schools (
  id uuid primary key default gen_random_uuid(),
  project_id uuid not null references public.projects (id) on delete cascade,
  school_id uuid not null references public.schools (id) on delete cascade,
  status text not null default 'pending' check (status in ('pending', 'active', 'declined', 'ended')),
  invited_by uuid references public.profiles (id) on delete set null,
  owner_approved_by uuid references public.profiles (id) on delete set null,
  owner_approved_at timestamptz,
  partner_approved_by uuid references public.profiles (id) on delete set null,
  partner_approved_at timestamptz,
  partner_lead_id uuid references public.profiles (id) on delete set null,
  decided_at timestamptz,
  created_at timestamptz not null default now()
);
create unique index project_schools_open on public.project_schools (project_id, school_id)
  where status in ('pending', 'active');

create table public.project_teams (
  id uuid primary key default gen_random_uuid(),
  project_id uuid not null references public.projects (id) on delete cascade,
  name text not null check (char_length(btrim(name)) between 1 and 60),
  created_at timestamptz not null default now(),
  unique (project_id, name)
);

create table public.project_members (
  project_id uuid not null references public.projects (id) on delete cascade,
  user_id uuid not null references public.profiles (id) on delete cascade,
  role text not null default 'member' check (role in ('lead', 'member')),
  school_id uuid not null references public.schools (id) on delete cascade,
  team_id uuid references public.project_teams (id) on delete set null,
  added_by uuid references public.profiles (id) on delete set null,
  added_at timestamptz not null default now(),
  primary key (project_id, user_id)
);
create index project_members_user_idx on public.project_members (user_id);

create table public.project_milestones (
  id uuid primary key default gen_random_uuid(),
  project_id uuid not null references public.projects (id) on delete cascade,
  title text not null check (char_length(btrim(title)) between 1 and 120),
  due_on date,
  done_at timestamptz,
  created_at timestamptz not null default now()
);
create index project_milestones_project_idx on public.project_milestones (project_id);

create table public.project_tasks (
  id uuid primary key default gen_random_uuid(),
  project_id uuid not null references public.projects (id) on delete cascade,
  title text not null check (char_length(btrim(title)) between 1 and 160),
  description text check (char_length(description) <= 2000),
  team_id uuid references public.project_teams (id) on delete set null,
  assignee_id uuid references public.profiles (id) on delete set null,
  milestone_id uuid references public.project_milestones (id) on delete set null,
  status text not null default 'todo' check (status in ('todo', 'doing', 'done')),
  due_on date,
  done_at timestamptz,
  done_by uuid references public.profiles (id) on delete set null,
  created_by uuid references public.profiles (id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index project_tasks_project_idx on public.project_tasks (project_id);
create trigger project_tasks_updated_at before update on public.project_tasks
  for each row execute function private.set_updated_at();

-- Punkte-Ereignisse: unveränderlich, bleiben auch beim Löschen bestehen (keine Abzüge).
create table public.project_events (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles (id) on delete cascade,
  kind text not null check (kind in ('task', 'project')),
  ref_id uuid not null,
  occurred_at timestamptz not null default now()
);
create unique index project_events_task_once on public.project_events (ref_id) where kind = 'task';
create unique index project_events_project_once on public.project_events (ref_id, user_id) where kind = 'project';
create index project_events_user_idx on public.project_events (user_id, occurred_at);

create table public.project_materials (
  id uuid primary key default gen_random_uuid(),
  project_id uuid not null references public.projects (id) on delete cascade,
  title text not null check (char_length(btrim(title)) between 1 and 120),
  url text check (url ~ '^https://[^[:space:]<>"]+$' and char_length(url) <= 500),
  note text check (char_length(note) <= 2000),
  created_by uuid references public.profiles (id) on delete set null,
  created_at timestamptz not null default now(),
  constraint material_has_content check (url is not null or note is not null)
);
create index project_materials_project_idx on public.project_materials (project_id);

create table public.project_comments (
  id uuid primary key default gen_random_uuid(),
  project_id uuid not null references public.projects (id) on delete cascade,
  task_id uuid references public.project_tasks (id) on delete cascade,
  author_id uuid references public.profiles (id) on delete set null,
  body text not null check (char_length(btrim(body)) between 1 and 2000),
  is_update boolean not null default false,
  status text not null default 'published' check (status in ('published', 'pending', 'hidden')),
  moderated_by uuid references public.profiles (id) on delete set null,
  moderated_at timestamptz,
  created_at timestamptz not null default now()
);
create index project_comments_project_idx on public.project_comments (project_id, created_at);

create function private.valid_result_sections(p jsonb)
returns boolean language sql immutable set search_path = '' as $$
  select jsonb_typeof(p) = 'array' and jsonb_array_length(p) <= 20
     and not exists (
       select 1 from jsonb_array_elements(p) e
        where jsonb_typeof(e) <> 'object'
           or jsonb_typeof(e -> 'heading') is distinct from 'string'
           or jsonb_typeof(e -> 'body') is distinct from 'string'
           or char_length(e ->> 'heading') not between 1 and 120
           or char_length(e ->> 'body') > 4000
           or (select count(*) from jsonb_object_keys(e)) <> 2)
$$;

create table public.project_results (
  id uuid primary key default gen_random_uuid(),
  project_id uuid not null references public.projects (id) on delete cascade,
  team_id uuid references public.project_teams (id) on delete set null,
  kind text not null default 'result' check (kind in ('result', 'presentation')),
  title text not null check (char_length(btrim(title)) between 3 and 120),
  summary text check (char_length(summary) <= 2000),
  sections jsonb not null default '[]' check (private.valid_result_sections(sections)),
  status text not null default 'draft' check (status in ('draft', 'final')),
  visibility text not null default 'members' check (visibility in ('members', 'class', 'school')),
  shared_by uuid references public.profiles (id) on delete set null,
  shared_at timestamptz,
  created_by uuid references public.profiles (id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint shared_results_final check (visibility = 'members' or status = 'final')
);
create index project_results_project_idx on public.project_results (project_id);
create trigger project_results_updated_at before update on public.project_results
  for each row execute function private.set_updated_at();

create table public.project_ideas (
  id uuid primary key default gen_random_uuid(),
  school_id uuid not null references public.schools (id) on delete cascade,
  class_id uuid not null references public.classes (id) on delete cascade,
  author_id uuid not null references public.profiles (id) on delete cascade,
  title text not null check (char_length(btrim(title)) between 3 and 120),
  description text check (char_length(description) <= 2000),
  status text not null default 'open' check (status in ('open', 'accepted', 'declined')),
  decided_by uuid references public.profiles (id) on delete set null,
  decided_at timestamptz,
  note text check (char_length(note) <= 500),
  project_id uuid references public.projects (id) on delete set null,
  created_at timestamptz not null default now()
);
create index project_ideas_class_idx on public.project_ideas (class_id, status);
create index project_ideas_author_idx on public.project_ideas (author_id);

-- Punkte für Projekte (Lernen + Projekte; nie für Check-ins/Reflexionen)
update public.app_settings
   set value = value || '{"project_task": 10, "project": 20}'::jsonb
 where key = 'growth.points';

-- -----------------------------------------------------------------------------
-- RLS: alles gesperrt, Zugriff nur über Funktionen
-- -----------------------------------------------------------------------------
alter table public.projects enable row level security;
alter table public.project_schools enable row level security;
alter table public.project_teams enable row level security;
alter table public.project_members enable row level security;
alter table public.project_milestones enable row level security;
alter table public.project_tasks enable row level security;
alter table public.project_events enable row level security;
alter table public.project_materials enable row level security;
alter table public.project_comments enable row level security;
alter table public.project_results enable row level security;
alter table public.project_ideas enable row level security;
revoke all on public.projects, public.project_schools, public.project_teams, public.project_members,
  public.project_milestones, public.project_tasks, public.project_events, public.project_materials,
  public.project_comments, public.project_results, public.project_ideas
  from public, anon, authenticated;
grant all on public.projects, public.project_schools, public.project_teams, public.project_members,
  public.project_milestones, public.project_tasks, public.project_events, public.project_materials,
  public.project_comments, public.project_results, public.project_ideas
  to service_role;

-- -----------------------------------------------------------------------------
-- Hilfsfunktionen
-- -----------------------------------------------------------------------------
create function private.project_name(p_user uuid)
returns text language sql stable security definer set search_path = '' as $$
  select coalesce(p.display_name, p.username::text) from public.profiles p where p.id = p_user
$$;

-- Schule nimmt am Projekt teil: Trägerschule oder aktive Partnerschule.
create function private.project_school_active(p_project uuid, p_school uuid)
returns boolean language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.projects p where p.id = p_project and p.school_id = p_school)
      or exists (select 1 from public.project_schools ps
                  where ps.project_id = p_project and ps.school_id = p_school and ps.status = 'active')
$$;

create function private.project_partnered(p_project uuid)
returns boolean language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.project_schools ps where ps.project_id = p_project and ps.status = 'active')
$$;

-- Rolle im Projekt (null = kein Zugriff). Gilt nur, solange die Person aktiv zur
-- teilnehmenden Schule gehört und das Konto nicht gesperrt ist.
create function private.project_role(p_project uuid, p_user uuid default auth.uid())
returns text language sql stable security definer set search_path = '' as $$
  select m.role from public.project_members m
   where m.project_id = p_project and m.user_id = p_user
     and private.account_active(p_user)
     and private.project_school_active(p_project, m.school_id)
     and (case when m.role = 'lead' then private.is_school_teacher(m.school_id, p_user)
               else private.is_school_teacher(m.school_id, p_user)
                 or private.is_active_student_of_school(m.school_id, p_user) end)
$$;

create function private.project_member_school(p_project uuid, p_user uuid default auth.uid())
returns uuid language sql stable security definer set search_path = '' as $$
  select m.school_id from public.project_members m where m.project_id = p_project and m.user_id = p_user
$$;

create function private.assert_project_member(p_project uuid)
returns text language plpgsql stable security definer set search_path = '' as $$
declare v_role text := private.project_role(p_project);
begin
  if auth.uid() is null or v_role is null then
    raise exception 'not allowed' using errcode = '42501';
  end if;
  return v_role;
end;
$$;

create function private.assert_project_lead(p_project uuid)
returns void language plpgsql stable security definer set search_path = '' as $$
begin
  if private.assert_project_member(p_project) <> 'lead' then
    raise exception 'not allowed' using errcode = '42501';
  end if;
end;
$$;

-- Schreibzugriff: Projekt nicht archiviert; für Schüler:innen gilt eine Community-Einschränkung.
create function private.assert_project_writable(p_project uuid, p_require_open boolean default true)
returns text language plpgsql stable security definer set search_path = '' as $$
declare
  v_role text := private.assert_project_member(p_project);
  v_status text;
begin
  select status into v_status from public.projects where id = p_project;
  if v_status = 'archived' or (p_require_open and v_status = 'completed' and v_role <> 'lead') then
    raise exception 'project closed' using errcode = '42501';
  end if;
  if v_role = 'member' and private.restricted_until() is not null then
    raise exception 'restricted' using errcode = 'RS423';
  end if;
  return v_role;
end;
$$;

create function private.can_view_result(p_result uuid, p_user uuid default auth.uid())
returns boolean language sql stable security definer set search_path = '' as $$
  select exists (
    select 1 from public.project_results r
      join public.projects p on p.id = r.project_id
     where r.id = p_result and private.account_active(p_user)
       and (
         private.project_role(p.id, p_user) is not null
         or (r.status = 'final' and r.visibility = 'class' and p.class_id is not null and (
               private.is_class_teacher(p.class_id, p_user)
               or exists (select 1 from public.class_memberships cm
                           where cm.class_id = p.class_id and cm.student_id = p_user and cm.status = 'active')))
         or (r.status = 'final' and r.visibility = 'school' and exists (
               select 1 from public.schools s
                where private.project_school_active(p.id, s.id)
                  and (private.is_school_teacher(s.id, p_user) or private.is_active_student_of_school(s.id, p_user))))
       )
  )
$$;

create function private.award_task_points(p_task uuid)
returns void language plpgsql security definer set search_path = '' as $$
declare
  t public.project_tasks;
  v_user uuid;
begin
  select * into t from public.project_tasks where id = p_task;
  v_user := coalesce(t.assignee_id, t.done_by);
  if v_user is not null and private.project_role(t.project_id, v_user) = 'member' then
    insert into public.project_events (user_id, kind, ref_id) values (v_user, 'task', p_task)
    on conflict do nothing;
  end if;
end;
$$;

-- -----------------------------------------------------------------------------
-- Projekte anlegen und verwalten
-- -----------------------------------------------------------------------------
create function public.my_project_contexts()
returns jsonb language sql stable security definer set search_path = '' as $$
  select jsonb_build_object(
    'schools', coalesce((
      select jsonb_agg(jsonb_build_object('id', s.id, 'name', s.name) order by s.name)
        from public.schools s where private.is_school_teacher(s.id)), '[]'::jsonb),
    'classes', coalesce((
      select jsonb_agg(jsonb_build_object('id', c.id, 'name', c.name, 'schoolId', c.school_id) order by c.name)
        from public.classes c where c.archived_at is null and private.is_class_teacher(c.id)), '[]'::jsonb))
$$;

create function private.add_class_students(p_project uuid, p_class uuid)
returns void language sql security definer set search_path = '' as $$
  insert into public.project_members (project_id, user_id, role, school_id, added_by)
  select p_project, cm.student_id, 'member', c.school_id, auth.uid()
    from public.class_memberships cm join public.classes c on c.id = cm.class_id
   where cm.class_id = p_class and cm.status = 'active'
  on conflict do nothing
$$;

create function public.create_project(
  p_school uuid, p_class uuid, p_title text, p_description text, p_goals text, p_theme text,
  p_starts date, p_ends date, p_add_class boolean default false
) returns uuid language plpgsql volatile security definer set search_path = '' as $$
declare v_id uuid;
begin
  if auth.uid() is null or not private.account_active() or not private.is_school_teacher(p_school) then
    raise exception 'not allowed' using errcode = '42501';
  end if;
  if p_class is not null and (private.class_school(p_class) is distinct from p_school
      or not private.is_class_teacher(p_class)
      or exists (select 1 from public.classes c where c.id = p_class and c.archived_at is not null)) then
    raise exception 'not allowed' using errcode = '42501';
  end if;
  if not private.hit_rate_limit('project_create', auth.uid()::text, 20, 86400) then
    raise exception 'rate limited' using errcode = 'RS429';
  end if;
  insert into public.projects (school_id, class_id, title, description, goals, theme, starts_on, ends_on, is_demo, created_by)
  values (p_school, p_class, btrim(p_title), nullif(btrim(p_description), ''), nullif(btrim(p_goals), ''),
          coalesce(p_theme, 'other'), p_starts, p_ends, coalesce(private.school_is_demo(p_school), false), auth.uid())
  returning id into v_id;
  insert into public.project_members (project_id, user_id, role, school_id, added_by)
  values (v_id, auth.uid(), 'lead', p_school, auth.uid());
  if p_class is not null and coalesce(p_add_class, false) then
    perform private.add_class_students(v_id, p_class);
  end if;
  perform private.audit('project.create', 'projects', v_id, p_school);
  return v_id;
end;
$$;

create function public.update_project(
  p_project uuid, p_title text, p_description text, p_goals text, p_theme text, p_starts date, p_ends date
) returns void language plpgsql volatile security definer set search_path = '' as $$
begin
  perform private.assert_project_lead(p_project);
  update public.projects
     set title = btrim(p_title), description = nullif(btrim(p_description), ''), goals = nullif(btrim(p_goals), ''),
         theme = coalesce(p_theme, 'other'), starts_on = p_starts, ends_on = p_ends
   where id = p_project;
end;
$$;

create function public.set_project_status(p_project uuid, p_status text)
returns void language plpgsql volatile security definer set search_path = '' as $$
declare p public.projects;
begin
  perform private.assert_project_lead(p_project);
  select * into p from public.projects where id = p_project;
  if private.project_member_school(p_project) is distinct from p.school_id then
    raise exception 'not allowed' using errcode = '42501';  -- nur Lehrkräfte der Trägerschule
  end if;
  if p_status not in ('planning', 'active', 'completed', 'archived') then
    raise exception 'invalid status' using errcode = '22023';
  end if;
  update public.projects
     set status = p_status,
         completed_at = case when p_status = 'completed' then coalesce(completed_at, now()) else completed_at end
   where id = p_project;
  if p_status = 'completed' then
    -- einmalige Punkte für alle teilnehmenden Lernenden (keine Abzüge bei späterem Wiederöffnen)
    insert into public.project_events (user_id, kind, ref_id)
    select m.user_id, 'project', p_project from public.project_members m
     where m.project_id = p_project and private.project_role(p_project, m.user_id) = 'member'
    on conflict do nothing;
  end if;
  perform private.audit('project.status', 'projects', p_project, p.school_id, jsonb_build_object('status', p_status));
end;
$$;

create function public.delete_project(p_project uuid, p_confirm_title text)
returns void language plpgsql volatile security definer set search_path = '' as $$
declare p public.projects;
begin
  perform private.assert_project_lead(p_project);
  select * into p from public.projects where id = p_project;
  if private.project_member_school(p_project) is distinct from p.school_id then
    raise exception 'not allowed' using errcode = '42501';
  end if;
  if btrim(coalesce(p_confirm_title, '')) <> p.title then
    raise exception 'confirmation mismatch' using errcode = '22023';
  end if;
  delete from public.projects where id = p_project;
  perform private.audit('project.delete', 'projects', p_project, p.school_id);
end;
$$;

create function public.my_projects()
returns table (
  id uuid, title text, theme text, status text, class_name text, school_name text, role text,
  is_owner_school boolean, partner_count integer, tasks_total integer, tasks_done integer,
  my_open_tasks integer, ends_on date, updated_at timestamptz
) language sql stable security definer set search_path = '' as $$
  select p.id, p.title, p.theme, p.status, c.name, s.name, private.project_role(p.id),
         m.school_id = p.school_id,
         (select count(*)::int from public.project_schools ps where ps.project_id = p.id and ps.status = 'active'),
         (select count(*)::int from public.project_tasks t where t.project_id = p.id),
         (select count(*)::int from public.project_tasks t where t.project_id = p.id and t.status = 'done'),
         (select count(*)::int from public.project_tasks t
           where t.project_id = p.id and t.assignee_id = auth.uid() and t.status <> 'done'),
         p.ends_on, p.updated_at
    from public.project_members m
    join public.projects p on p.id = m.project_id
    join public.schools s on s.id = p.school_id
    left join public.classes c on c.id = p.class_id
   where m.user_id = auth.uid() and private.project_role(p.id) is not null
   order by (p.status = 'archived'), (p.status = 'completed'), p.updated_at desc
$$;

create function public.project_detail(p_project uuid)
returns jsonb language plpgsql stable security definer set search_path = '' as $$
declare
  v_role text := private.project_role(p_project);
  v_me uuid := auth.uid();
  v_my_school uuid := private.project_member_school(p_project);
  v_my_team uuid;
  p public.projects;
begin
  if v_me is null or v_role is null then
    return null;
  end if;
  select * into p from public.projects where id = p_project;
  select team_id into v_my_team from public.project_members where project_id = p_project and user_id = v_me;
  return jsonb_build_object(
    'id', p.id, 'title', p.title, 'description', p.description, 'goals', p.goals, 'theme', p.theme,
    'status', p.status, 'startsOn', p.starts_on, 'endsOn', p.ends_on, 'isDemo', p.is_demo,
    'classId', p.class_id, 'className', (select c.name from public.classes c where c.id = p.class_id),
    'role', v_role, 'isOwnerLead', v_role = 'lead' and v_my_school = p.school_id,
    'myTeamId', v_my_team, 'partnered', private.project_partnered(p.id),
    'schools', (
      select jsonb_agg(x order by (x ->> 'owner')::boolean desc, x ->> 'name') from (
        select jsonb_build_object('id', s.id, 'name', s.name, 'owner', true, 'status', 'active', 'partnershipId', null) as x
          from public.schools s where s.id = p.school_id
        union all
        select jsonb_build_object('id', s.id, 'name', s.name, 'owner', false, 'status', ps.status, 'partnershipId', ps.id)
          from public.project_schools ps join public.schools s on s.id = ps.school_id
         where ps.project_id = p.id and ps.status in ('pending', 'active')) q),
    'teams', coalesce((
      select jsonb_agg(jsonb_build_object('id', t.id, 'name', t.name) order by t.name)
        from public.project_teams t where t.project_id = p.id), '[]'::jsonb),
    'members', coalesce((
      select jsonb_agg(jsonb_build_object(
               'userId', m.user_id, 'name', private.project_name(m.user_id), 'role', m.role,
               'schoolId', m.school_id, 'schoolName', s.name, 'teamId', m.team_id, 'isMe', m.user_id = v_me,
               'manageable', v_role = 'lead' and m.school_id = v_my_school)
             order by m.role, private.project_name(m.user_id))
        from public.project_members m join public.schools s on s.id = m.school_id
       where m.project_id = p.id and private.project_role(p.id, m.user_id) is not null), '[]'::jsonb),
    'milestones', coalesce((
      select jsonb_agg(jsonb_build_object('id', ms.id, 'title', ms.title, 'dueOn', ms.due_on, 'doneAt', ms.done_at,
               'tasksTotal', (select count(*) from public.project_tasks t where t.milestone_id = ms.id),
               'tasksDone', (select count(*) from public.project_tasks t where t.milestone_id = ms.id and t.status = 'done'))
             order by ms.due_on nulls last, ms.created_at)
        from public.project_milestones ms where ms.project_id = p.id), '[]'::jsonb),
    'tasks', coalesce((
      select jsonb_agg(jsonb_build_object(
               'id', t.id, 'title', t.title, 'description', t.description, 'status', t.status,
               'teamId', t.team_id, 'assigneeId', t.assignee_id,
               'assigneeName', case when t.assignee_id is not null then private.project_name(t.assignee_id) end,
               'milestoneId', t.milestone_id, 'dueOn', t.due_on, 'doneAt', t.done_at,
               'canEdit', v_role = 'lead' or (t.created_by = v_me and t.status <> 'done'),
               'canSetStatus', v_role = 'lead' or t.assignee_id = v_me or t.created_by = v_me
                  or (t.assignee_id is null and (t.team_id is null or t.team_id = v_my_team)),
               'comments', (select count(*) from public.project_comments pc
                             where pc.task_id = t.id and pc.status = 'published'))
             order by (t.status = 'done'), t.due_on nulls last, t.created_at)
        from public.project_tasks t where t.project_id = p.id), '[]'::jsonb),
    'materials', coalesce((
      select jsonb_agg(jsonb_build_object('id', mt.id, 'title', mt.title, 'url', mt.url, 'note', mt.note,
               'createdAt', mt.created_at) order by mt.created_at desc)
        from public.project_materials mt where mt.project_id = p.id), '[]'::jsonb),
    'pendingComments', case when v_role = 'lead' then (
      select count(*) from public.project_comments pc where pc.project_id = p.id and pc.status = 'pending') else 0 end
  );
end;
$$;

-- -----------------------------------------------------------------------------
-- Mitglieder und Projektgruppen
-- -----------------------------------------------------------------------------
-- Kandidat:innen: nur aus der eigenen Schule der Lehrkraft – Schüler:innen aus
-- Klassen, die sie unterrichtet, und Lehrkräfte derselben Schule.
create function public.project_member_candidates(p_project uuid)
returns table (user_id uuid, name text, kind text, class_name text)
language plpgsql stable security definer set search_path = '' as $$
declare v_school uuid;
begin
  perform private.assert_project_lead(p_project);
  v_school := private.project_member_school(p_project);
  return query
    select distinct on (cm.student_id) cm.student_id, private.project_name(cm.student_id), 'student'::text, c.name
      from public.class_memberships cm join public.classes c on c.id = cm.class_id
     where c.school_id = v_school and c.archived_at is null and cm.status = 'active'
       and private.is_class_teacher(c.id)
       and not exists (select 1 from public.project_members m where m.project_id = p_project and m.user_id = cm.student_id)
    union all
    select sm.user_id, private.project_name(sm.user_id), 'teacher'::text, null::text
      from public.school_memberships sm
     where sm.school_id = v_school and sm.member_role = 'teacher' and sm.status = 'active'
       and private.is_school_teacher(v_school, sm.user_id)
       and not exists (select 1 from public.project_members m where m.project_id = p_project and m.user_id = sm.user_id);
end;
$$;

create function public.add_project_members(p_project uuid, p_users uuid[], p_role text default 'member')
returns integer language plpgsql volatile security definer set search_path = '' as $$
declare
  v_school uuid;
  v_user uuid;
  v_count integer := 0;
begin
  perform private.assert_project_lead(p_project);
  v_school := private.project_member_school(p_project);
  if p_role not in ('lead', 'member') or coalesce(array_length(p_users, 1), 0) = 0
     or array_length(p_users, 1) > 100 then
    raise exception 'invalid input' using errcode = '22023';
  end if;
  if (select count(*) from public.project_members where project_id = p_project) + array_length(p_users, 1) > 200 then
    raise exception 'member limit' using errcode = 'RS429';
  end if;
  foreach v_user in array p_users loop
    if not exists (select 1 from public.project_member_candidates(p_project) c
                    where c.user_id = v_user and (p_role = 'member' or c.kind = 'teacher')) then
      raise exception 'not allowed' using errcode = '42501';
    end if;
    insert into public.project_members (project_id, user_id, role, school_id, added_by)
    values (p_project, v_user, p_role, v_school, auth.uid());
    v_count := v_count + 1;
  end loop;
  perform private.audit('project.members_add', 'projects', p_project, v_school, jsonb_build_object('count', v_count));
  return v_count;
end;
$$;

create function public.remove_project_member(p_project uuid, p_user uuid)
returns void language plpgsql volatile security definer set search_path = '' as $$
declare
  m public.project_members;
  v_owner uuid;
begin
  perform private.assert_project_lead(p_project);
  select * into m from public.project_members where project_id = p_project and user_id = p_user;
  if m.user_id is null or m.school_id is distinct from private.project_member_school(p_project) then
    raise exception 'not allowed' using errcode = '42501';
  end if;
  select school_id into v_owner from public.projects where id = p_project;
  if m.role = 'lead' and m.school_id = v_owner and (
       select count(*) from public.project_members x
        where x.project_id = p_project and x.role = 'lead' and x.school_id = v_owner) <= 1 then
    raise exception 'last lead' using errcode = '22023';
  end if;
  update public.project_tasks set assignee_id = null where project_id = p_project and assignee_id = p_user;
  delete from public.project_members where project_id = p_project and user_id = p_user;
  perform private.audit('project.member_remove', 'projects', p_project, m.school_id);
end;
$$;

create function public.save_project_team(p_project uuid, p_team uuid, p_name text)
returns uuid language plpgsql volatile security definer set search_path = '' as $$
declare v_id uuid;
begin
  perform private.assert_project_lead(p_project);
  if p_team is null then
    if (select count(*) from public.project_teams where project_id = p_project) >= 20 then
      raise exception 'team limit' using errcode = 'RS429';
    end if;
    insert into public.project_teams (project_id, name) values (p_project, btrim(p_name)) returning id into v_id;
  else
    update public.project_teams set name = btrim(p_name)
     where id = p_team and project_id = p_project returning id into v_id;
    if v_id is null then raise exception 'not allowed' using errcode = '42501'; end if;
  end if;
  return v_id;
end;
$$;

create function public.delete_project_team(p_team uuid)
returns void language plpgsql volatile security definer set search_path = '' as $$
declare v_project uuid;
begin
  select project_id into v_project from public.project_teams where id = p_team;
  if v_project is null then raise exception 'not allowed' using errcode = '42501'; end if;
  perform private.assert_project_lead(v_project);
  delete from public.project_teams where id = p_team;
end;
$$;

create function public.set_member_team(p_project uuid, p_user uuid, p_team uuid)
returns void language plpgsql volatile security definer set search_path = '' as $$
begin
  perform private.assert_project_lead(p_project);
  if p_team is not null and not exists (select 1 from public.project_teams where id = p_team and project_id = p_project) then
    raise exception 'not allowed' using errcode = '42501';
  end if;
  update public.project_members set team_id = p_team where project_id = p_project and user_id = p_user;
  if not found then raise exception 'not allowed' using errcode = '42501'; end if;
end;
$$;

-- -----------------------------------------------------------------------------
-- Meilensteine und Aufgaben
-- -----------------------------------------------------------------------------
create function public.save_milestone(p_project uuid, p_milestone uuid, p_title text, p_due date)
returns uuid language plpgsql volatile security definer set search_path = '' as $$
declare v_id uuid;
begin
  perform private.assert_project_lead(p_project);
  perform private.assert_project_writable(p_project);
  if p_milestone is null then
    if (select count(*) from public.project_milestones where project_id = p_project) >= 30 then
      raise exception 'milestone limit' using errcode = 'RS429';
    end if;
    insert into public.project_milestones (project_id, title, due_on) values (p_project, btrim(p_title), p_due)
    returning id into v_id;
  else
    update public.project_milestones set title = btrim(p_title), due_on = p_due
     where id = p_milestone and project_id = p_project returning id into v_id;
    if v_id is null then raise exception 'not allowed' using errcode = '42501'; end if;
  end if;
  return v_id;
end;
$$;

create function public.set_milestone_done(p_milestone uuid, p_done boolean)
returns void language plpgsql volatile security definer set search_path = '' as $$
declare v_project uuid;
begin
  select project_id into v_project from public.project_milestones where id = p_milestone;
  if v_project is null then raise exception 'not allowed' using errcode = '42501'; end if;
  perform private.assert_project_lead(v_project);
  update public.project_milestones set done_at = case when p_done then coalesce(done_at, now()) end where id = p_milestone;
end;
$$;

create function public.delete_milestone(p_milestone uuid)
returns void language plpgsql volatile security definer set search_path = '' as $$
declare v_project uuid;
begin
  select project_id into v_project from public.project_milestones where id = p_milestone;
  if v_project is null then raise exception 'not allowed' using errcode = '42501'; end if;
  perform private.assert_project_lead(v_project);
  delete from public.project_milestones where id = p_milestone;
end;
$$;

create function public.save_project_task(
  p_project uuid, p_task uuid, p_title text, p_description text, p_team uuid, p_assignee uuid,
  p_milestone uuid, p_due date
) returns uuid language plpgsql volatile security definer set search_path = '' as $$
declare
  v_role text := private.assert_project_writable(p_project);
  t public.project_tasks;
  v_id uuid;
begin
  if p_team is not null and not exists (select 1 from public.project_teams where id = p_team and project_id = p_project) then
    raise exception 'not allowed' using errcode = '42501';
  end if;
  if p_milestone is not null and not exists (
       select 1 from public.project_milestones where id = p_milestone and project_id = p_project) then
    raise exception 'not allowed' using errcode = '42501';
  end if;
  if p_assignee is not null and private.project_role(p_project, p_assignee) is null then
    raise exception 'not allowed' using errcode = '42501';
  end if;
  if p_task is null then
    if (select count(*) from public.project_tasks where project_id = p_project) >= 300 then
      raise exception 'task limit' using errcode = 'RS429';
    end if;
    if not private.hit_rate_limit('project_task', auth.uid()::text, 60, 3600) then
      raise exception 'rate limited' using errcode = 'RS429';
    end if;
    insert into public.project_tasks (project_id, title, description, team_id, assignee_id, milestone_id, due_on, created_by)
    values (p_project, btrim(p_title), nullif(btrim(p_description), ''), p_team, p_assignee, p_milestone, p_due, auth.uid())
    returning id into v_id;
  else
    select * into t from public.project_tasks where id = p_task and project_id = p_project;
    if t.id is null or not (v_role = 'lead' or (t.created_by = auth.uid() and t.status <> 'done')) then
      raise exception 'not allowed' using errcode = '42501';
    end if;
    update public.project_tasks
       set title = btrim(p_title), description = nullif(btrim(p_description), ''), team_id = p_team,
           assignee_id = p_assignee, milestone_id = p_milestone, due_on = p_due
     where id = p_task returning id into v_id;
  end if;
  return v_id;
end;
$$;

create function public.set_task_status(p_task uuid, p_status text)
returns void language plpgsql volatile security definer set search_path = '' as $$
declare
  t public.project_tasks;
  v_role text;
  v_team uuid;
begin
  select * into t from public.project_tasks where id = p_task;
  if t.id is null then raise exception 'not allowed' using errcode = '42501'; end if;
  v_role := private.assert_project_writable(t.project_id);
  select team_id into v_team from public.project_members where project_id = t.project_id and user_id = auth.uid();
  if not (v_role = 'lead' or t.assignee_id = auth.uid() or t.created_by = auth.uid()
          or (t.assignee_id is null and (t.team_id is null or t.team_id = v_team))) then
    raise exception 'not allowed' using errcode = '42501';
  end if;
  if p_status not in ('todo', 'doing', 'done') then
    raise exception 'invalid status' using errcode = '22023';
  end if;
  update public.project_tasks
     set status = p_status,
         done_at = case when p_status = 'done' then coalesce(done_at, now()) end,
         done_by = case when p_status = 'done' then coalesce(done_by, auth.uid()) end
   where id = p_task;
  if p_status = 'done' then
    perform private.award_task_points(p_task);
  end if;
end;
$$;

create function public.delete_project_task(p_task uuid)
returns void language plpgsql volatile security definer set search_path = '' as $$
declare
  t public.project_tasks;
  v_role text;
begin
  select * into t from public.project_tasks where id = p_task;
  if t.id is null then raise exception 'not allowed' using errcode = '42501'; end if;
  v_role := private.assert_project_writable(t.project_id);
  if not (v_role = 'lead' or (t.created_by = auth.uid() and t.status <> 'done')) then
    raise exception 'not allowed' using errcode = '42501';
  end if;
  delete from public.project_tasks where id = p_task;
end;
$$;

-- -----------------------------------------------------------------------------
-- Materialien (Text und https-Links; Dateien folgen mit Medienprüfung)
-- -----------------------------------------------------------------------------
create function public.save_project_material(p_project uuid, p_material uuid, p_title text, p_url text, p_note text)
returns uuid language plpgsql volatile security definer set search_path = '' as $$
declare v_id uuid;
begin
  perform private.assert_project_lead(p_project);
  if p_material is null then
    if (select count(*) from public.project_materials where project_id = p_project) >= 50 then
      raise exception 'material limit' using errcode = 'RS429';
    end if;
    insert into public.project_materials (project_id, title, url, note, created_by)
    values (p_project, btrim(p_title), nullif(btrim(p_url), ''), nullif(btrim(p_note), ''), auth.uid())
    returning id into v_id;
  else
    update public.project_materials
       set title = btrim(p_title), url = nullif(btrim(p_url), ''), note = nullif(btrim(p_note), '')
     where id = p_material and project_id = p_project returning id into v_id;
    if v_id is null then raise exception 'not allowed' using errcode = '42501'; end if;
  end if;
  return v_id;
end;
$$;

create function public.delete_project_material(p_material uuid)
returns void language plpgsql volatile security definer set search_path = '' as $$
declare v_project uuid;
begin
  select project_id into v_project from public.project_materials where id = p_material;
  if v_project is null then raise exception 'not allowed' using errcode = '42501'; end if;
  perform private.assert_project_lead(v_project);
  delete from public.project_materials where id = p_material;
end;
$$;

-- -----------------------------------------------------------------------------
-- Austausch: Kommentare und Projektupdates
-- -----------------------------------------------------------------------------
create function public.project_comments(p_project uuid, p_task uuid default null)
returns table (
  id uuid, task_id uuid, author_name text, author_school text, is_me boolean, is_update boolean,
  status text, body text, created_at timestamptz, can_moderate boolean, can_delete boolean
) language plpgsql stable security definer set search_path = '' as $$
declare v_role text := private.project_role(p_project);
begin
  if auth.uid() is null or v_role is null then
    return;
  end if;
  return query
    select c.id, c.task_id, private.project_name(c.author_id), s.name, c.author_id = auth.uid(), c.is_update,
           c.status, c.body, c.created_at, v_role = 'lead', c.author_id = auth.uid() or v_role = 'lead'
      from public.project_comments c
      left join public.project_members m on m.project_id = c.project_id and m.user_id = c.author_id
      left join public.schools s on s.id = m.school_id
     where c.project_id = p_project
       and (p_task is null or c.task_id = p_task)
       and (c.status = 'published' or v_role = 'lead' or (c.status = 'pending' and c.author_id = auth.uid()))
     order by c.created_at desc
     limit 200;
end;
$$;

create function public.add_project_comment(p_project uuid, p_task uuid, p_body text, p_update boolean default false)
returns jsonb language plpgsql volatile security definer set search_path = '' as $$
declare
  v_role text := private.assert_project_writable(p_project);
  v_status text;
  v_id uuid;
begin
  if coalesce(p_update, false) and v_role <> 'lead' then
    raise exception 'not allowed' using errcode = '42501';
  end if;
  if p_task is not null and not exists (select 1 from public.project_tasks where id = p_task and project_id = p_project) then
    raise exception 'not allowed' using errcode = '42501';
  end if;
  if (select count(*) from public.project_comments where project_id = p_project) >= 2000 then
    raise exception 'comment limit' using errcode = 'RS429';
  end if;
  if not private.hit_rate_limit('project_comment', auth.uid()::text, 30, 3600) then
    raise exception 'rate limited' using errcode = 'RS429';
  end if;
  -- schulübergreifend: Beiträge von Schüler:innen erst nach Freigabe durch eine Projektlehrkraft
  v_status := case when v_role = 'member' and private.project_partnered(p_project) then 'pending' else 'published' end;
  insert into public.project_comments (project_id, task_id, author_id, body, is_update, status)
  values (p_project, p_task, auth.uid(), btrim(p_body), coalesce(p_update, false), v_status)
  returning id into v_id;
  return jsonb_build_object('id', v_id, 'status', v_status);
end;
$$;

create function public.moderate_project_comment(p_comment uuid, p_action text)
returns void language plpgsql volatile security definer set search_path = '' as $$
declare c public.project_comments;
begin
  select * into c from public.project_comments where id = p_comment;
  if c.id is null then raise exception 'not allowed' using errcode = '42501'; end if;
  perform private.assert_project_lead(c.project_id);
  if p_action not in ('approve', 'hide', 'restore') then
    raise exception 'invalid action' using errcode = '22023';
  end if;
  update public.project_comments
     set status = case when p_action = 'hide' then 'hidden' else 'published' end,
         moderated_by = auth.uid(), moderated_at = now()
   where id = p_comment;
  perform private.audit('project.comment_' || p_action, 'project_comments', p_comment,
    (select school_id from public.projects where id = c.project_id));
end;
$$;

create function public.delete_project_comment(p_comment uuid)
returns void language plpgsql volatile security definer set search_path = '' as $$
declare c public.project_comments;
begin
  select * into c from public.project_comments where id = p_comment;
  if c.id is null or (c.author_id is distinct from auth.uid()
                      and private.project_role(c.project_id) is distinct from 'lead') then
    raise exception 'not allowed' using errcode = '42501';
  end if;
  perform private.assert_project_member(c.project_id);
  delete from public.project_comments where id = p_comment;
end;
$$;

-- -----------------------------------------------------------------------------
-- Ergebnisse und Präsentationen
-- -----------------------------------------------------------------------------
create function private.can_edit_result(p_result uuid)
returns boolean language sql stable security definer set search_path = '' as $$
  select exists (
    select 1 from public.project_results r
     where r.id = p_result
       and (private.project_role(r.project_id) = 'lead'
            or (private.project_role(r.project_id) = 'member' and (
                  r.created_by = auth.uid()
                  or (r.team_id is not null and r.team_id = (
                        select m.team_id from public.project_members m
                         where m.project_id = r.project_id and m.user_id = auth.uid()))))))
$$;

create function public.save_project_result(
  p_project uuid, p_result uuid, p_kind text, p_title text, p_summary text, p_sections jsonb, p_team uuid
) returns uuid language plpgsql volatile security definer set search_path = '' as $$
declare
  v_role text := private.assert_project_writable(p_project);
  v_id uuid;
begin
  if p_team is not null and not exists (select 1 from public.project_teams where id = p_team and project_id = p_project) then
    raise exception 'not allowed' using errcode = '42501';
  end if;
  if p_result is null then
    if (select count(*) from public.project_results where project_id = p_project) >= 100 then
      raise exception 'result limit' using errcode = 'RS429';
    end if;
    if not private.hit_rate_limit('project_result', auth.uid()::text, 30, 3600) then
      raise exception 'rate limited' using errcode = 'RS429';
    end if;
    insert into public.project_results (project_id, team_id, kind, title, summary, sections, created_by)
    values (p_project, p_team, coalesce(p_kind, 'result'), btrim(p_title), nullif(btrim(p_summary), ''),
            coalesce(p_sections, '[]'::jsonb), auth.uid())
    returning id into v_id;
  else
    if not private.can_edit_result(p_result)
       or not exists (select 1 from public.project_results where id = p_result and project_id = p_project) then
      raise exception 'not allowed' using errcode = '42501';
    end if;
    -- Änderungen durch Lernende nehmen eine Freigabe zurück: die Lehrkraft gibt erneut frei.
    update public.project_results
       set kind = coalesce(p_kind, kind), title = btrim(p_title), summary = nullif(btrim(p_summary), ''),
           sections = coalesce(p_sections, '[]'::jsonb), team_id = p_team,
           status = case when v_role = 'lead' then status else 'draft' end,
           visibility = case when v_role = 'lead' then visibility else 'members' end,
           shared_at = case when v_role = 'lead' then shared_at end,
           shared_by = case when v_role = 'lead' then shared_by end
     where id = p_result returning id into v_id;
  end if;
  return v_id;
end;
$$;

create function public.set_result_status(p_result uuid, p_status text)
returns void language plpgsql volatile security definer set search_path = '' as $$
declare v_project uuid;
begin
  select project_id into v_project from public.project_results where id = p_result;
  if v_project is null or not private.can_edit_result(p_result) then
    raise exception 'not allowed' using errcode = '42501';
  end if;
  perform private.assert_project_writable(v_project);
  if p_status not in ('draft', 'final') then
    raise exception 'invalid status' using errcode = '22023';
  end if;
  update public.project_results
     set status = p_status,
         visibility = case when p_status = 'draft' then 'members' else visibility end,
         shared_at = case when p_status = 'draft' then null else shared_at end,
         shared_by = case when p_status = 'draft' then null else shared_by end
   where id = p_result;
end;
$$;

create function public.share_project_result(p_result uuid, p_visibility text)
returns void language plpgsql volatile security definer set search_path = '' as $$
declare
  r public.project_results;
  p public.projects;
begin
  select * into r from public.project_results where id = p_result;
  if r.id is null then raise exception 'not allowed' using errcode = '42501'; end if;
  perform private.assert_project_lead(r.project_id);
  select * into p from public.projects where id = r.project_id;
  if p_visibility not in ('members', 'class', 'school')
     or (p_visibility = 'class' and p.class_id is null)
     or (p_visibility <> 'members' and r.status <> 'final') then
    raise exception 'invalid visibility' using errcode = '22023';
  end if;
  update public.project_results
     set visibility = p_visibility,
         shared_by = case when p_visibility = 'members' then null else auth.uid() end,
         shared_at = case when p_visibility = 'members' then null else now() end
   where id = p_result;
  perform private.audit('project.result_share', 'project_results', p_result, p.school_id,
    jsonb_build_object('visibility', p_visibility));
end;
$$;

create function public.delete_project_result(p_result uuid)
returns void language plpgsql volatile security definer set search_path = '' as $$
declare r public.project_results;
begin
  select * into r from public.project_results where id = p_result;
  if r.id is null or not (private.project_role(r.project_id) = 'lead'
                          or (private.project_role(r.project_id) = 'member' and r.created_by = auth.uid())) then
    raise exception 'not allowed' using errcode = '42501';
  end if;
  delete from public.project_results where id = p_result;
end;
$$;

create function public.project_results(p_project uuid)
returns table (
  id uuid, kind text, title text, summary text, sections jsonb, status text, visibility text,
  team_id uuid, team_name text, updated_at timestamptz, can_edit boolean
) language plpgsql stable security definer set search_path = '' as $$
begin
  if private.project_role(p_project) is null then
    return;
  end if;
  return query
    select r.id, r.kind, r.title, r.summary, r.sections, r.status, r.visibility, r.team_id, t.name, r.updated_at,
           private.can_edit_result(r.id)
      from public.project_results r left join public.project_teams t on t.id = r.team_id
     where r.project_id = p_project
     order by r.updated_at desc;
end;
$$;

-- Ergebnis-Detail: für Mitglieder und – nach Freigabe – für Klasse/Schule; ohne Personennamen.
create function public.result_detail(p_result uuid)
returns jsonb language sql stable security definer set search_path = '' as $$
  select jsonb_build_object(
           'id', r.id, 'projectId', p.id, 'projectTitle', p.title, 'theme', p.theme, 'kind', r.kind,
           'title', r.title, 'summary', r.summary, 'sections', r.sections, 'status', r.status,
           'visibility', r.visibility, 'teamName', t.name, 'updatedAt', r.updated_at,
           'isMember', private.project_role(p.id) is not null,
           'canEdit', private.can_edit_result(r.id),
           'isLead', private.project_role(p.id) = 'lead',
           'hasClass', p.class_id is not null,
           'teamId', r.team_id)
    from public.project_results r
    join public.projects p on p.id = r.project_id
    left join public.project_teams t on t.id = r.team_id
   where r.id = p_result and auth.uid() is not null and private.can_view_result(r.id)
$$;

create function public.shared_results()
returns table (
  id uuid, project_title text, theme text, kind text, title text, summary text, team_name text,
  visibility text, shared_at timestamptz
) language sql stable security definer set search_path = '' as $$
  select r.id, p.title, p.theme, r.kind, r.title, r.summary, t.name, r.visibility, r.shared_at
    from public.project_results r
    join public.projects p on p.id = r.project_id
    left join public.project_teams t on t.id = r.team_id
   where auth.uid() is not null and r.status = 'final' and r.visibility in ('class', 'school')
     and private.project_role(p.id) is null and private.can_view_result(r.id)
   order by r.shared_at desc
   limit 50
$$;

-- -----------------------------------------------------------------------------
-- Projektideen von Schüler:innen
-- -----------------------------------------------------------------------------
create function public.submit_project_idea(p_class uuid, p_title text, p_description text)
returns uuid language plpgsql volatile security definer set search_path = '' as $$
declare v_id uuid;
begin
  if auth.uid() is null or not private.account_active() or not exists (
       select 1 from public.class_memberships cm join public.classes c on c.id = cm.class_id
        where cm.class_id = p_class and cm.student_id = auth.uid() and cm.status = 'active' and c.archived_at is null) then
    raise exception 'not allowed' using errcode = '42501';
  end if;
  if private.restricted_until() is not null then
    raise exception 'restricted' using errcode = 'RS423';
  end if;
  if (select count(*) from public.project_ideas where author_id = auth.uid() and status = 'open') >= 10
     or not private.hit_rate_limit('project_idea', auth.uid()::text, 5, 86400) then
    raise exception 'rate limited' using errcode = 'RS429';
  end if;
  insert into public.project_ideas (school_id, class_id, author_id, title, description)
  values (private.class_school(p_class), p_class, auth.uid(), btrim(p_title), nullif(btrim(p_description), ''))
  returning id into v_id;
  return v_id;
end;
$$;

create function public.my_project_ideas()
returns table (id uuid, class_name text, title text, description text, status text, note text,
               project_id uuid, created_at timestamptz)
language sql stable security definer set search_path = '' as $$
  select i.id, c.name, i.title, i.description, i.status, i.note,
         case when i.project_id is not null and private.project_role(i.project_id) is not null then i.project_id end,
         i.created_at
    from public.project_ideas i join public.classes c on c.id = i.class_id
   where i.author_id = auth.uid()
   order by i.created_at desc
$$;

create function public.withdraw_project_idea(p_idea uuid)
returns void language plpgsql volatile security definer set search_path = '' as $$
begin
  delete from public.project_ideas where id = p_idea and author_id = auth.uid() and status = 'open';
  if not found then raise exception 'not allowed' using errcode = '42501'; end if;
end;
$$;

-- Für Lehrkräfte: offene und entschiedene Ideen der Klassen, die sie unterrichten.
create function public.class_project_ideas(p_class uuid default null)
returns table (id uuid, class_id uuid, class_name text, author_name text, title text, description text,
               status text, note text, project_id uuid, created_at timestamptz)
language sql stable security definer set search_path = '' as $$
  select i.id, i.class_id, c.name, private.project_name(i.author_id), i.title, i.description, i.status, i.note,
         i.project_id, i.created_at
    from public.project_ideas i join public.classes c on c.id = i.class_id
   where auth.uid() is not null and private.is_class_teacher(i.class_id)
     and (p_class is null or i.class_id = p_class)
   order by (i.status <> 'open'), i.created_at desc
   limit 200
$$;

create function public.decide_project_idea(p_idea uuid, p_accept boolean, p_note text)
returns uuid language plpgsql volatile security definer set search_path = '' as $$
declare
  i public.project_ideas;
  v_project uuid;
begin
  select * into i from public.project_ideas where id = p_idea;
  if i.id is null or i.status <> 'open' or not private.is_class_teacher(i.class_id) or not private.account_active() then
    raise exception 'not allowed' using errcode = '42501';
  end if;
  if p_accept then
    v_project := public.create_project(i.school_id, i.class_id, i.title, i.description, null, 'other', null, null, false);
    if private.project_role(v_project, i.author_id) is null
       and exists (select 1 from public.class_memberships cm
                    where cm.class_id = i.class_id and cm.student_id = i.author_id and cm.status = 'active') then
      insert into public.project_members (project_id, user_id, role, school_id, added_by)
      values (v_project, i.author_id, 'member', i.school_id, auth.uid()) on conflict do nothing;
    end if;
  end if;
  update public.project_ideas
     set status = case when p_accept then 'accepted' else 'declined' end, decided_by = auth.uid(), decided_at = now(),
         note = nullif(btrim(p_note), ''), project_id = v_project
   where id = p_idea;
  return v_project;
end;
$$;

-- -----------------------------------------------------------------------------
-- Partnerschulen (Freigabe beider Schulen)
-- -----------------------------------------------------------------------------
create function public.partner_school_options(p_project uuid)
returns table (id uuid, name text) language plpgsql stable security definer set search_path = '' as $$
declare p public.projects;
begin
  perform private.assert_project_lead(p_project);
  select * into p from public.projects where projects.id = p_project;
  if private.project_member_school(p_project) is distinct from p.school_id then
    raise exception 'not allowed' using errcode = '42501';
  end if;
  return query
    select s.id, s.name from public.schools s
     where s.id <> p.school_id and s.is_demo = p.is_demo
       and not exists (select 1 from public.project_schools ps
                        where ps.project_id = p_project and ps.school_id = s.id and ps.status in ('pending', 'active'))
     order by s.name;
end;
$$;

create function public.invite_partner_school(p_project uuid, p_school uuid)
returns uuid language plpgsql volatile security definer set search_path = '' as $$
declare v_id uuid;
begin
  if not exists (select 1 from public.partner_school_options(p_project) o where o.id = p_school) then
    raise exception 'not allowed' using errcode = '42501';
  end if;
  if (select count(*) from public.project_schools where project_id = p_project and status in ('pending', 'active')) >= 5 then
    raise exception 'partner limit' using errcode = 'RS429';
  end if;
  insert into public.project_schools (project_id, school_id, invited_by) values (p_project, p_school, auth.uid())
  returning id into v_id;
  perform private.audit('project.partner_invite', 'project_schools', v_id,
    (select school_id from public.projects where id = p_project), jsonb_build_object('partner', p_school));
  return v_id;
end;
$$;

-- Offene Partnerschaften für die Schuladministration (je fehlender Zustimmung eine Zeile).
create function public.pending_project_partnerships()
returns table (
  id uuid, side text, project_id uuid, project_title text, project_description text, project_goals text,
  owner_school text, partner_school text, partner_school_id uuid, owner_approved boolean, created_at timestamptz
) language sql stable security definer set search_path = '' as $$
  select ps.id, side.s, p.id, p.title, p.description, p.goals, os.name, pts.name, pts.id,
         ps.owner_approved_at is not null, ps.created_at
    from public.project_schools ps
    join public.projects p on p.id = ps.project_id
    join public.schools os on os.id = p.school_id
    join public.schools pts on pts.id = ps.school_id
    cross join lateral (
      select 'owner'::text as s
       where ps.owner_approved_at is null and private.has_permission('schools.manage', p.school_id)
      union all
      select 'partner'
       where ps.partner_approved_at is null and private.has_permission('schools.manage', ps.school_id)) side
   where auth.uid() is not null and ps.status = 'pending'
   order by ps.created_at
$$;

create function public.partner_lead_candidates(p_partnership uuid)
returns table (user_id uuid, name text) language plpgsql stable security definer set search_path = '' as $$
declare v_school uuid;
begin
  select school_id into v_school from public.project_schools where id = p_partnership and status = 'pending';
  if v_school is null or not private.has_permission('schools.manage', v_school) then
    raise exception 'not allowed' using errcode = '42501';
  end if;
  return query
    select sm.user_id, private.project_name(sm.user_id) from public.school_memberships sm
     where sm.school_id = v_school and sm.member_role = 'teacher' and sm.status = 'active'
       and private.is_school_teacher(v_school, sm.user_id)
     order by 2;
end;
$$;

create function public.decide_project_partnership(p_partnership uuid, p_side text, p_approve boolean, p_lead uuid default null)
returns text language plpgsql volatile security definer set search_path = '' as $$
declare
  ps public.project_schools;
  p public.projects;
  v_status text;
begin
  select * into ps from public.project_schools where id = p_partnership;
  if ps.id is null or ps.status <> 'pending' or auth.uid() is null then
    raise exception 'not allowed' using errcode = '42501';
  end if;
  select * into p from public.projects where id = ps.project_id;
  if p_side = 'owner' then
    if ps.owner_approved_at is not null or not private.has_permission('schools.manage', p.school_id) then
      raise exception 'not allowed' using errcode = '42501';
    end if;
  elsif p_side = 'partner' then
    if ps.partner_approved_at is not null or not private.has_permission('schools.manage', ps.school_id) then
      raise exception 'not allowed' using errcode = '42501';
    end if;
    if p_approve and (p_lead is null or not private.is_school_teacher(ps.school_id, p_lead)) then
      raise exception 'lead required' using errcode = '22023';
    end if;
  else
    raise exception 'invalid side' using errcode = '22023';
  end if;

  if not p_approve then
    update public.project_schools set status = 'declined', decided_at = now() where id = p_partnership;
    v_status := 'declined';
  else
    if p_side = 'owner' then
      update public.project_schools set owner_approved_by = auth.uid(), owner_approved_at = now()
       where id = p_partnership returning * into ps;
    else
      update public.project_schools
         set partner_approved_by = auth.uid(), partner_approved_at = now(), partner_lead_id = p_lead
       where id = p_partnership returning * into ps;
    end if;
    v_status := 'pending';
    if ps.owner_approved_at is not null and ps.partner_approved_at is not null then
      update public.project_schools set status = 'active', decided_at = now() where id = p_partnership;
      insert into public.project_members (project_id, user_id, role, school_id, added_by)
      values (ps.project_id, ps.partner_lead_id, 'lead', ps.school_id, auth.uid())
      on conflict (project_id, user_id) do update set role = 'lead', school_id = excluded.school_id;
      v_status := 'active';
    end if;
  end if;
  perform private.audit('project.partner_' || case when p_approve then 'approve' else 'decline' end,
    'project_schools', p_partnership, case when p_side = 'owner' then p.school_id else ps.school_id end,
    jsonb_build_object('side', p_side));
  return v_status;
end;
$$;

-- Beenden: Projektlehrkräfte beider Seiten oder die Schuladministration einer der Schulen.
create function public.end_project_partnership(p_partnership uuid)
returns void language plpgsql volatile security definer set search_path = '' as $$
declare
  ps public.project_schools;
  v_owner uuid;
begin
  select * into ps from public.project_schools where id = p_partnership and status in ('pending', 'active');
  if ps.id is null then raise exception 'not allowed' using errcode = '42501'; end if;
  select school_id into v_owner from public.projects where id = ps.project_id;
  if not (private.project_role(ps.project_id) = 'lead'
          and private.project_member_school(ps.project_id) in (v_owner, ps.school_id))
     and not private.has_permission('schools.manage', v_owner)
     and not private.has_permission('schools.manage', ps.school_id) then
    raise exception 'not allowed' using errcode = '42501';
  end if;
  update public.project_schools set status = 'ended', decided_at = now() where id = p_partnership;
  perform private.audit('project.partner_end', 'project_schools', p_partnership, v_owner);
end;
$$;

-- -----------------------------------------------------------------------------
-- Punkte: Lernen + erreichte Ziele + Projektaufgaben/-abschlüsse
-- -----------------------------------------------------------------------------
create or replace function public.my_achievements()
returns jsonb language plpgsql stable security definer set search_path = '' as $$
declare
  v_user uuid := auth.uid();
  v_points jsonb := '{"content": 10, "module": 25, "goal": 20, "project_task": 10, "project": 20}'::jsonb
    || coalesce((select value from public.app_settings where key = 'growth.points'), '{}'::jsonb);
  v_result jsonb;
begin
  if v_user is null then
    raise exception 'not allowed' using errcode = '42501';
  end if;

  with firsts as (
    select e.content_id, min(e.occurred_at) as at
      from public.learning_events e
     where e.user_id = v_user and e.kind = 'completed'
     group by e.content_id
  ), units as (
    select f.content_id, f.at, mc.kind = 'exercise' as is_exercise, mc.module_id
      from firsts f join public.module_contents mc on mc.id = f.content_id
  ), modules_done as (
    select mc.module_id, max(u.at) as at
      from public.module_contents mc
      left join units u on u.content_id = mc.id
     where mc.status = 'published' and mc.is_required and mc.audience = 'learner'
       and mc.module_id in (select module_id from units)
     group by mc.module_id
    having bool_and(u.content_id is not null)
  ), goals as (
    select occurred_at as at from public.goal_events where user_id = v_user
  ), days as (
    select (min(at) at time zone 'Europe/Berlin')::date as d, min(at) as at
      from units group by (at at time zone 'Europe/Berlin')::date
  ), metric as (
    select 'contents' as m, at from units
    union all select 'exercises', at from units where is_exercise
    union all select 'modules', at from modules_done
    union all select 'goals', at from goals
    union all select 'learning_days', at from days
    union all select 'project_tasks', occurred_at from public.project_events where user_id = v_user and kind = 'task'
    union all select 'projects', occurred_at from public.project_events where user_id = v_user and kind = 'project'
  ), ranked as (
    select m, at, row_number() over (partition by m order by at) as n from metric
  ), counts as (
    select m, count(*)::int as c from metric group by m
  )
  select jsonb_build_object(
    'points',
      coalesce((select c from counts where m = 'contents'), 0) * (v_points ->> 'content')::int
      + coalesce((select c from counts where m = 'modules'), 0) * (v_points ->> 'module')::int
      + coalesce((select c from counts where m = 'goals'), 0) * (v_points ->> 'goal')::int
      + coalesce((select c from counts where m = 'project_tasks'), 0) * (v_points ->> 'project_task')::int
      + coalesce((select c from counts where m = 'projects'), 0) * (v_points ->> 'project')::int,
    'counts', jsonb_build_object(
      'contents', coalesce((select c from counts where m = 'contents'), 0),
      'exercises', coalesce((select c from counts where m = 'exercises'), 0),
      'modules', coalesce((select c from counts where m = 'modules'), 0),
      'goals', coalesce((select c from counts where m = 'goals'), 0),
      'learning_days', coalesce((select c from counts where m = 'learning_days'), 0),
      'project_tasks', coalesce((select c from counts where m = 'project_tasks'), 0),
      'projects', coalesce((select c from counts where m = 'projects'), 0)),
    'badges', coalesce((
      select jsonb_agg(jsonb_build_object(
               'key', b.key, 'metric', b.metric, 'threshold', b.threshold,
               'progress', least(coalesce((select c from counts where m = b.metric), 0), b.threshold),
               'earned_at', (select r.at from ranked r where r.m = b.metric and r.n = b.threshold))
             order by b.sort_order)
        from public.badges b), '[]'::jsonb)
  ) into v_result;
  return v_result;
end;
$$;

-- -----------------------------------------------------------------------------
-- Rechte
-- -----------------------------------------------------------------------------
do $$
declare r record;
begin
  -- interne Hilfsfunktionen: nicht direkt aufrufbar
  for r in
    select p.oid::regprocedure as sig from pg_proc p join pg_namespace n on n.oid = p.pronamespace
     where n.nspname = 'private' and p.proname in (
       'valid_result_sections', 'project_name', 'project_school_active', 'project_partnered', 'project_role',
       'project_member_school', 'assert_project_member', 'assert_project_lead', 'assert_project_writable',
       'can_view_result', 'award_task_points', 'add_class_students', 'can_edit_result')
  loop
    execute format('revoke all on function %s from public, anon, authenticated', r.sig);
  end loop;
  -- öffentliche RPCs: nur angemeldete Konten
  for r in
    select p.oid::regprocedure as sig from pg_proc p join pg_namespace n on n.oid = p.pronamespace
     where n.nspname = 'public' and p.proname in (
       'my_project_contexts', 'create_project', 'update_project', 'set_project_status', 'delete_project',
       'my_projects', 'project_detail', 'project_member_candidates', 'add_project_members', 'remove_project_member',
       'save_project_team', 'delete_project_team', 'set_member_team', 'save_milestone', 'set_milestone_done',
       'delete_milestone', 'save_project_task', 'set_task_status', 'delete_project_task', 'save_project_material',
       'delete_project_material', 'project_comments', 'add_project_comment', 'moderate_project_comment',
       'delete_project_comment', 'save_project_result', 'set_result_status', 'share_project_result',
       'delete_project_result', 'project_results', 'result_detail', 'shared_results', 'submit_project_idea',
       'my_project_ideas', 'withdraw_project_idea', 'class_project_ideas', 'decide_project_idea',
       'partner_school_options', 'invite_partner_school', 'pending_project_partnerships',
       'partner_lead_candidates', 'decide_project_partnership', 'end_project_partnership')
  loop
    execute format('revoke all on function %s from public, anon', r.sig);
    execute format('grant execute on function %s to authenticated, service_role', r.sig);
  end loop;
end;
$$;
