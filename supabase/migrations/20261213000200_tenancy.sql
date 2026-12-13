-- =============================================================================
-- RESO – Migration 2: Mandanten (Schulen), Klassen, Mitgliedschaften,
-- Eltern-Kind-Verknüpfungen, Sichtbarkeit von Profilen.
--
-- Grundsätze
-- * Demo-Konten und Demo-Schulen sind strikt getrennt von echten Daten
--   (Trigger private.assert_same_demo_scope).
-- * Schüler:innen treten einer Klasse nur auf Anfrage bei (status 'pending');
--   erst die Lehrkraft bestätigt (freigegebene Entscheidung).
-- * Klassenkamerad:innen sehen einander nicht. Lehrkräfte sehen nur Profile
--   (Alias/Benutzername) ihrer eigenen Schüler:innen – keine Check-ins o. Ä.
-- =============================================================================

create table public.schools (
  id uuid primary key default gen_random_uuid(),
  name text not null check (char_length(name) between 2 and 120),
  country text check (country ~ '^[A-Z]{2}$'),
  is_demo boolean not null default false,
  created_by uuid references public.profiles (id) on delete set null,
  archived_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create trigger schools_updated_at before update on public.schools
  for each row execute function private.set_updated_at();

alter table public.user_roles
  add constraint user_roles_school_fk foreign key (school_id) references public.schools (id) on delete cascade;

create table public.school_memberships (
  id uuid primary key default gen_random_uuid(),
  school_id uuid not null references public.schools (id) on delete cascade,
  user_id uuid not null references public.profiles (id) on delete cascade,
  member_role text not null check (member_role in ('teacher', 'student')),
  status text not null default 'active' check (status in ('active', 'removed')),
  created_at timestamptz not null default now(),
  unique (school_id, user_id, member_role)
);
create index school_memberships_user_idx on public.school_memberships (user_id) where status = 'active';

create table public.classes (
  id uuid primary key default gen_random_uuid(),
  school_id uuid not null references public.schools (id) on delete cascade,
  name text not null check (char_length(name) between 1 and 60),
  grade_label text check (char_length(grade_label) <= 20),
  school_year text check (school_year ~ '^\d{4}/\d{2}$'),
  created_by uuid references public.profiles (id) on delete set null,
  archived_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index classes_school_idx on public.classes (school_id);
create trigger classes_updated_at before update on public.classes
  for each row execute function private.set_updated_at();

create table public.class_teachers (
  class_id uuid not null references public.classes (id) on delete cascade,
  teacher_id uuid not null references public.profiles (id) on delete cascade,
  is_owner boolean not null default false,
  added_at timestamptz not null default now(),
  primary key (class_id, teacher_id)
);
create index class_teachers_teacher_idx on public.class_teachers (teacher_id);

create table public.class_memberships (
  id uuid primary key default gen_random_uuid(),
  class_id uuid not null references public.classes (id) on delete cascade,
  student_id uuid not null references public.profiles (id) on delete cascade,
  status text not null default 'pending' check (status in ('pending', 'active', 'rejected', 'removed')),
  requested_at timestamptz not null default now(),
  decided_at timestamptz,
  decided_by uuid references public.profiles (id) on delete set null,
  unique (class_id, student_id)
);
create index class_memberships_student_idx on public.class_memberships (student_id);

create table public.parent_student_links (
  id uuid primary key default gen_random_uuid(),
  parent_id uuid not null references public.profiles (id) on delete cascade,
  student_id uuid not null references public.profiles (id) on delete cascade,
  status text not null default 'active' check (status in ('active', 'revoked')),
  created_at timestamptz not null default now(),
  revoked_at timestamptz,
  revoked_by uuid references public.profiles (id) on delete set null,
  check (parent_id <> student_id)
);
create unique index parent_student_links_active_unique
  on public.parent_student_links (parent_id, student_id) where status = 'active';

-- -----------------------------------------------------------------------------
-- Integritätsregeln
-- -----------------------------------------------------------------------------
create function private.assert_same_demo_scope(p_user uuid, p_other_demo boolean)
returns void language plpgsql security definer set search_path = '' as $$
begin
  if private.is_demo_user(p_user) is distinct from p_other_demo then
    raise exception 'demo and real data must not be mixed' using errcode = '42501';
  end if;
end;
$$;

create function private.school_is_demo(p_school uuid)
returns boolean language sql stable security definer set search_path = '' as $$
  select s.is_demo from public.schools s where s.id = p_school
$$;

create function private.check_school_membership() returns trigger
language plpgsql security definer set search_path = '' as $$
declare v_kind text;
begin
  perform private.assert_same_demo_scope(new.user_id, private.school_is_demo(new.school_id));
  select account_kind into v_kind from public.profiles where id = new.user_id;
  if new.member_role = 'student' and v_kind <> 'student' then
    raise exception 'only student accounts can be student members' using errcode = '23514';
  end if;
  if new.member_role = 'teacher' and (v_kind = 'student' or not private.has_role('teacher', new.user_id)) then
    raise exception 'only teachers can be teacher members' using errcode = '23514';
  end if;
  return new;
end;
$$;
create trigger school_memberships_check before insert or update on public.school_memberships
  for each row execute function private.check_school_membership();

create function private.check_class_teacher() returns trigger
language plpgsql security definer set search_path = '' as $$
declare v_school uuid;
begin
  select school_id into v_school from public.classes where id = new.class_id;
  if not exists (
    select 1 from public.school_memberships m
    where m.school_id = v_school and m.user_id = new.teacher_id
      and m.member_role = 'teacher' and m.status = 'active'
  ) then
    raise exception 'teacher is not a member of the class school' using errcode = '23514';
  end if;
  return new;
end;
$$;
create trigger class_teachers_check before insert or update on public.class_teachers
  for each row execute function private.check_class_teacher();

create function private.check_class_membership() returns trigger
language plpgsql security definer set search_path = '' as $$
declare v_school uuid;
begin
  select school_id into v_school from public.classes where id = new.class_id;
  perform private.assert_same_demo_scope(new.student_id, private.school_is_demo(v_school));
  if not exists (select 1 from public.profiles where id = new.student_id and account_kind = 'student') then
    raise exception 'only student accounts can join classes' using errcode = '23514';
  end if;
  return new;
end;
$$;
create trigger class_memberships_check before insert or update on public.class_memberships
  for each row execute function private.check_class_membership();

create function private.check_parent_link() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  perform private.assert_same_demo_scope(new.parent_id, private.is_demo_user(new.student_id));
  if not private.has_role('parent', new.parent_id) then
    raise exception 'linking account is not a parent' using errcode = '23514';
  end if;
  if not exists (select 1 from public.profiles where id = new.student_id and account_kind = 'student') then
    raise exception 'linked account is not a student' using errcode = '23514';
  end if;
  return new;
end;
$$;
create trigger parent_student_links_check before insert or update on public.parent_student_links
  for each row execute function private.check_parent_link();

-- -----------------------------------------------------------------------------
-- RLS-Hilfsfunktionen
-- -----------------------------------------------------------------------------
create function private.is_school_member(p_school uuid, p_user uuid default auth.uid())
returns boolean language sql stable security definer set search_path = '' as $$
  select exists (
    select 1 from public.school_memberships m
    where m.school_id = p_school and m.user_id = p_user and m.status = 'active'
  )
$$;

create function private.is_school_teacher(p_school uuid, p_user uuid default auth.uid())
returns boolean language sql stable security definer set search_path = '' as $$
  select exists (
    select 1 from public.school_memberships m
    where m.school_id = p_school and m.user_id = p_user
      and m.member_role = 'teacher' and m.status = 'active'
  ) and private.has_role('teacher', p_user)
$$;

create function private.is_class_teacher(p_class uuid, p_user uuid default auth.uid())
returns boolean language sql stable security definer set search_path = '' as $$
  select exists (
    select 1 from public.class_teachers ct
    join public.classes c on c.id = ct.class_id
    where ct.class_id = p_class and ct.teacher_id = p_user
      and private.is_school_teacher(c.school_id, p_user)
  )
$$;

create function private.class_school(p_class uuid)
returns uuid language sql stable security definer set search_path = '' as $$
  select c.school_id from public.classes c where c.id = p_class
$$;

-- Lehrkraft unterrichtet die Person (aktive oder angefragte Mitgliedschaft).
create function private.teaches_student(p_student uuid, p_user uuid default auth.uid())
returns boolean language sql stable security definer set search_path = '' as $$
  select exists (
    select 1 from public.class_memberships cm
    where cm.student_id = p_student and cm.status in ('pending', 'active')
      and private.is_class_teacher(cm.class_id, p_user)
  )
$$;

create function private.is_parent_of(p_student uuid, p_user uuid default auth.uid())
returns boolean language sql stable security definer set search_path = '' as $$
  select exists (
    select 1 from public.parent_student_links l
    where l.parent_id = p_user and l.student_id = p_student and l.status = 'active'
  ) and private.has_role('parent', p_user)
$$;

-- Wer darf ein Profil (Stammdaten: Anzeigename/Alias, Benutzername, Sprache) sehen?
create function private.can_see_profile(p_target uuid, p_user uuid default auth.uid())
returns boolean language sql stable security definer set search_path = '' as $$
  select p_target = p_user
    or private.has_permission('users.read', null, p_user)
    or private.teaches_student(p_target, p_user)
    or private.is_parent_of(p_target, p_user)
    -- Lehrkräfte derselben Schule sehen einander
    or exists (
      select 1 from public.school_memberships a
      join public.school_memberships b on b.school_id = a.school_id
      where a.user_id = p_user and a.member_role = 'teacher' and a.status = 'active'
        and b.user_id = p_target and b.member_role = 'teacher' and b.status = 'active'
    )
    -- Schüler:innen sehen die Lehrkräfte ihrer aktiven Klassen
    or exists (
      select 1 from public.class_memberships cm
      join public.class_teachers ct on ct.class_id = cm.class_id
      where cm.student_id = p_user and cm.status = 'active' and ct.teacher_id = p_target
    )
    -- Schuladministration: Mitglieder der eigenen Schule
    or exists (
      select 1 from public.school_memberships m
      where m.user_id = p_target and m.status = 'active'
        and private.has_permission('users.read', m.school_id, p_user)
    )
$$;

-- -----------------------------------------------------------------------------
-- RPCs
-- -----------------------------------------------------------------------------
create function public.admin_create_school(p_name text, p_country text default null, p_is_demo boolean default false)
returns uuid language plpgsql security definer set search_path = '' as $$
declare v_id uuid;
begin
  if auth.uid() is null or not private.has_permission('schools.manage') then
    raise exception 'not allowed' using errcode = '42501';
  end if;
  insert into public.schools (name, country, is_demo, created_by)
  values (btrim(p_name), p_country, p_is_demo, auth.uid())
  returning id into v_id;
  perform private.audit('schools.create', 'schools', v_id, v_id, jsonb_build_object('is_demo', p_is_demo));
  return v_id;
end;
$$;

create function public.create_class(p_school uuid, p_name text, p_grade_label text default null, p_school_year text default null)
returns uuid language plpgsql security definer set search_path = '' as $$
declare
  v_id uuid;
  v_is_teacher boolean := private.is_school_teacher(p_school);
begin
  if auth.uid() is null or not (v_is_teacher or private.has_permission('classes.manage_all', p_school)) then
    raise exception 'not allowed' using errcode = '42501';
  end if;
  insert into public.classes (school_id, name, grade_label, school_year, created_by)
  values (p_school, btrim(p_name), nullif(btrim(p_grade_label), ''), nullif(btrim(p_school_year), ''), auth.uid())
  returning id into v_id;
  if v_is_teacher then
    insert into public.class_teachers (class_id, teacher_id, is_owner) values (v_id, auth.uid(), true);
  end if;
  perform private.audit('classes.create', 'classes', v_id, p_school);
  return v_id;
end;
$$;

create function public.add_class_teacher(p_class uuid, p_teacher uuid)
returns void language plpgsql security definer set search_path = '' as $$
declare v_school uuid := private.class_school(p_class);
begin
  if auth.uid() is null or v_school is null or not (
    exists (select 1 from public.class_teachers where class_id = p_class and teacher_id = auth.uid() and is_owner)
    or private.has_permission('classes.manage_all', v_school)
  ) then
    raise exception 'not allowed' using errcode = '42501';
  end if;
  insert into public.class_teachers (class_id, teacher_id) values (p_class, p_teacher)
  on conflict do nothing;
  perform private.audit('classes.add_teacher', 'classes', p_class, v_school, jsonb_build_object('teacher_id', p_teacher));
end;
$$;

-- Lehrkraft bestätigt oder lehnt eine Beitrittsanfrage ab.
create function public.decide_join_request(p_membership uuid, p_approve boolean)
returns text language plpgsql security definer set search_path = '' as $$
declare
  v_row public.class_memberships;
  v_school uuid;
  v_status text := case when p_approve then 'active' else 'rejected' end;
begin
  select * into v_row from public.class_memberships where id = p_membership for update;
  if not found or auth.uid() is null then
    raise exception 'not allowed' using errcode = '42501';
  end if;
  v_school := private.class_school(v_row.class_id);
  if not (private.is_class_teacher(v_row.class_id) or private.has_permission('classes.manage_all', v_school)) then
    raise exception 'not allowed' using errcode = '42501';
  end if;
  if v_row.status <> 'pending' then
    raise exception 'request already decided' using errcode = '55000';
  end if;
  update public.class_memberships
     set status = v_status, decided_at = now(), decided_by = auth.uid()
   where id = p_membership;
  if p_approve then
    insert into public.school_memberships (school_id, user_id, member_role)
    values (v_school, v_row.student_id, 'student')
    on conflict (school_id, user_id, member_role) do update set status = 'active';
  end if;
  perform private.audit('classes.join_' || case when p_approve then 'approved' else 'rejected' end,
    'class_memberships', p_membership, v_school, jsonb_build_object('class_id', v_row.class_id));
  return v_status;
end;
$$;

create function public.remove_student_from_class(p_membership uuid)
returns void language plpgsql security definer set search_path = '' as $$
declare v_row public.class_memberships; v_school uuid;
begin
  select * into v_row from public.class_memberships where id = p_membership for update;
  if not found or auth.uid() is null then
    raise exception 'not allowed' using errcode = '42501';
  end if;
  v_school := private.class_school(v_row.class_id);
  if not (private.is_class_teacher(v_row.class_id) or private.has_permission('classes.manage_all', v_school)) then
    raise exception 'not allowed' using errcode = '42501';
  end if;
  update public.class_memberships set status = 'removed', decided_at = now(), decided_by = auth.uid()
   where id = p_membership;
  perform private.audit('classes.remove_student', 'class_memberships', p_membership, v_school,
    jsonb_build_object('class_id', v_row.class_id));
end;
$$;

create function public.revoke_parent_link(p_link uuid)
returns void language plpgsql security definer set search_path = '' as $$
declare v_row public.parent_student_links;
begin
  select * into v_row from public.parent_student_links where id = p_link and status = 'active' for update;
  if not found or auth.uid() is null then
    raise exception 'not allowed' using errcode = '42501';
  end if;
  if not (v_row.parent_id = auth.uid() or private.has_permission('users.manage_roles')) then
    raise exception 'not allowed' using errcode = '42501';
  end if;
  update public.parent_student_links set status = 'revoked', revoked_at = now(), revoked_by = auth.uid()
   where id = p_link;
  perform private.audit('parents.unlink', 'parent_student_links', p_link, null,
    jsonb_build_object('student_id', v_row.student_id));
end;
$$;

-- -----------------------------------------------------------------------------
-- RLS
-- -----------------------------------------------------------------------------
alter table public.schools enable row level security;
alter table public.school_memberships enable row level security;
alter table public.classes enable row level security;
alter table public.class_teachers enable row level security;
alter table public.class_memberships enable row level security;
alter table public.parent_student_links enable row level security;

revoke all on public.schools, public.school_memberships, public.classes, public.class_teachers,
  public.class_memberships, public.parent_student_links from anon;
-- Schreibzugriffe ausschließlich über die RPCs oben (bzw. Klassen-Stammdaten).
revoke insert, update, delete, truncate on public.schools, public.school_memberships, public.class_teachers,
  public.class_memberships, public.parent_student_links from authenticated;
revoke insert, update, delete, truncate on public.classes from authenticated;
grant update (name, grade_label, school_year, archived_at) on public.classes to authenticated;
grant update (name, country, archived_at) on public.schools to authenticated;

create policy "schools visible to members and managers" on public.schools for select to authenticated
  using (
    (select private.is_school_member(id))
    or private.has_permission('schools.manage', id)
    or private.has_permission('users.read', id)
  );
create policy "schools managers update" on public.schools for update to authenticated
  using (private.has_permission('schools.manage', id))
  with check (private.has_permission('schools.manage', id));

create policy "school_memberships visible" on public.school_memberships for select to authenticated
  using (
    user_id = (select auth.uid())
    or private.has_permission('users.read', school_id)
    or (member_role = 'teacher' and private.is_school_teacher(school_id))
    or (member_role = 'student' and private.teaches_student(user_id))
  );

create policy "classes visible" on public.classes for select to authenticated
  using (
    private.is_class_teacher(id)
    or private.has_permission('classes.manage_all', school_id)
    or exists (
      select 1 from public.class_memberships cm
      where cm.class_id = classes.id and cm.student_id = (select auth.uid()) and cm.status in ('pending', 'active')
    )
  );
create policy "classes teachers update" on public.classes for update to authenticated
  using (private.is_class_teacher(id) or private.has_permission('classes.manage_all', school_id))
  with check (private.is_class_teacher(id) or private.has_permission('classes.manage_all', school_id));

create policy "class_teachers visible" on public.class_teachers for select to authenticated
  using (
    teacher_id = (select auth.uid())
    or private.is_class_teacher(class_id)
    or private.has_permission('classes.manage_all', private.class_school(class_id))
    or exists (
      select 1 from public.class_memberships cm
      where cm.class_id = class_teachers.class_id and cm.student_id = (select auth.uid()) and cm.status = 'active'
    )
  );

create policy "class_memberships visible" on public.class_memberships for select to authenticated
  using (
    student_id = (select auth.uid())
    or private.is_class_teacher(class_id)
    or private.has_permission('classes.manage_all', private.class_school(class_id))
  );

create policy "parent links visible" on public.parent_student_links for select to authenticated
  using (
    parent_id = (select auth.uid())
    or student_id = (select auth.uid())
    or (select private.has_permission('users.read'))
  );

-- Profile: erweiterte Sichtbarkeit (ersetzt die beiden Lese-Policies aus Migration 1)
drop policy "profiles own read" on public.profiles;
drop policy "profiles admin read" on public.profiles;
create policy "profiles visible" on public.profiles for select to authenticated
  using (private.can_see_profile(id));

-- -----------------------------------------------------------------------------
-- Funktionsrechte
-- -----------------------------------------------------------------------------
revoke all on function private.assert_same_demo_scope(uuid, boolean), private.check_school_membership(),
  private.check_class_teacher(), private.check_class_membership(), private.check_parent_link()
  from public, anon, authenticated;
revoke all on function private.school_is_demo(uuid), private.is_school_member(uuid, uuid),
  private.is_school_teacher(uuid, uuid), private.is_class_teacher(uuid, uuid), private.class_school(uuid),
  private.teaches_student(uuid, uuid), private.is_parent_of(uuid, uuid), private.can_see_profile(uuid, uuid)
  from public, anon;
grant execute on function private.school_is_demo(uuid), private.is_school_member(uuid, uuid),
  private.is_school_teacher(uuid, uuid), private.is_class_teacher(uuid, uuid), private.class_school(uuid),
  private.teaches_student(uuid, uuid), private.is_parent_of(uuid, uuid), private.can_see_profile(uuid, uuid)
  to authenticated, service_role;

revoke all on function public.admin_create_school(text, text, boolean), public.create_class(uuid, text, text, text),
  public.add_class_teacher(uuid, uuid), public.decide_join_request(uuid, boolean),
  public.remove_student_from_class(uuid), public.revoke_parent_link(uuid) from public, anon;
grant execute on function public.admin_create_school(text, text, boolean), public.create_class(uuid, text, text, text),
  public.add_class_teacher(uuid, uuid), public.decide_join_request(uuid, boolean),
  public.remove_student_from_class(uuid), public.revoke_parent_link(uuid) to authenticated, service_role;
