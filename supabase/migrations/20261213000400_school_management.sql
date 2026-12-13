-- =============================================================================
-- RESO – Migration 4: Schulverwaltung (Phase 4)
-- Schul- und Klassenstammdaten, Archivierung/Übernahme/Löschen von Klassen,
-- Schülerverwaltung (von Lehrkräften angelegte Konten, Zugänge sperren,
-- verschieben, Sammel-Einmalcodes), Importprotokoll, Produkte, Lizenzen,
-- Produktfreischaltung je Klasse, Aktivierungscodes, Ablauferinnerungen.
--
-- Grundsätze
-- * Alle Änderungen laufen über SECURITY-DEFINER-RPCs mit Berechtigungsprüfung
--   und Audit-Eintrag; direkte Tabellenschreibrechte für `authenticated` gibt
--   es nicht.
-- * Lizenzen sperren bei Ablauf nur Inhalte, nie das Konto.
-- * Plätze (max_seats) zählen aktive Schüler:innen in nicht archivierten
--   Klassen, für die die Lizenz freigeschaltet ist.
-- * Demo-Lizenzen und echte Lizenzen werden strikt getrennt.
-- =============================================================================

-- -----------------------------------------------------------------------------
-- Schulen: Stammdaten
-- -----------------------------------------------------------------------------
alter table public.schools
  add column city text check (char_length(city) between 1 and 80),
  add column school_type text check (school_type in ('primary', 'secondary', 'grammar', 'vocational', 'special_needs', 'other')),
  add column contact_name text check (char_length(contact_name) between 1 and 120),
  add column contact_email extensions.citext check (contact_email ~ '^[^@\s]+@[^@\s]+\.[^@\s]+$' and char_length(contact_email) <= 254);

-- Schreibzugriff nur noch per RPC (Audit).
drop policy "schools managers update" on public.schools;
revoke update on public.schools from authenticated;

drop function public.admin_create_school(text, text, boolean);
create function public.admin_create_school(
  p_name text, p_country text default null, p_is_demo boolean default false,
  p_city text default null, p_school_type text default null,
  p_contact_name text default null, p_contact_email text default null
) returns uuid language plpgsql security definer set search_path = '' as $$
declare v_id uuid;
begin
  -- Nur globale Schulverwaltung (Schuladmins sind auf ihre Schule beschränkt).
  if auth.uid() is null or not private.has_permission('schools.manage') then
    raise exception 'not allowed' using errcode = '42501';
  end if;
  insert into public.schools (name, country, is_demo, city, school_type, contact_name, contact_email, created_by)
  values (btrim(p_name), nullif(btrim(p_country), ''), p_is_demo, nullif(btrim(p_city), ''), nullif(p_school_type, ''),
          nullif(btrim(p_contact_name), ''), nullif(lower(btrim(p_contact_email)), ''), auth.uid())
  returning id into v_id;
  perform private.audit('schools.create', 'schools', v_id, v_id, jsonb_build_object('is_demo', p_is_demo));
  return v_id;
end;
$$;

create function public.update_school(
  p_school uuid, p_name text, p_country text, p_city text, p_school_type text,
  p_contact_name text, p_contact_email text, p_archived boolean
) returns void language plpgsql security definer set search_path = '' as $$
begin
  if auth.uid() is null or not private.has_permission('schools.manage', p_school) then
    raise exception 'not allowed' using errcode = '42501';
  end if;
  update public.schools
     set name = btrim(p_name),
         country = nullif(btrim(p_country), ''),
         city = nullif(btrim(p_city), ''),
         school_type = nullif(p_school_type, ''),
         contact_name = nullif(btrim(p_contact_name), ''),
         contact_email = nullif(lower(btrim(p_contact_email)), ''),
         archived_at = case when p_archived then coalesce(archived_at, now()) end
   where id = p_school;
  if not found then
    raise exception 'not allowed' using errcode = '42501';
  end if;
  perform private.audit('schools.update', 'schools', p_school, p_school, jsonb_build_object('archived', p_archived));
end;
$$;

-- -----------------------------------------------------------------------------
-- Klassen: Zeitraum, Archivierung, Übernahme, Löschen
-- -----------------------------------------------------------------------------
alter table public.classes
  add column starts_on date,
  add column ends_on date,
  add constraint classes_period check (ends_on is null or starts_on is null or ends_on >= starts_on);

drop policy "classes teachers update" on public.classes;
revoke update on public.classes from authenticated;

create function private.can_manage_class(p_class uuid, p_user uuid default auth.uid())
returns boolean language sql stable security definer set search_path = '' as $$
  select private.is_class_teacher(p_class, p_user)
      or private.has_permission('classes.manage_all', private.class_school(p_class), p_user)
$$;

drop function public.create_class(uuid, text, text, text);
create function public.create_class(
  p_school uuid, p_name text, p_grade_label text default null, p_school_year text default null,
  p_starts_on date default null, p_ends_on date default null
) returns uuid language plpgsql security definer set search_path = '' as $$
declare
  v_id uuid;
  v_is_teacher boolean := private.is_school_teacher(p_school);
begin
  if auth.uid() is null or not (v_is_teacher or private.has_permission('classes.manage_all', p_school)) then
    raise exception 'not allowed' using errcode = '42501';
  end if;
  if exists (select 1 from public.schools where id = p_school and archived_at is not null) then
    raise exception 'school is archived' using errcode = '55000';
  end if;
  insert into public.classes (school_id, name, grade_label, school_year, starts_on, ends_on, created_by)
  values (p_school, btrim(p_name), nullif(btrim(p_grade_label), ''), nullif(btrim(p_school_year), ''),
          p_starts_on, p_ends_on, auth.uid())
  returning id into v_id;
  if v_is_teacher then
    insert into public.class_teachers (class_id, teacher_id, is_owner) values (v_id, auth.uid(), true);
  end if;
  perform private.audit('classes.create', 'classes', v_id, p_school);
  return v_id;
end;
$$;

create function public.update_class(
  p_class uuid, p_name text, p_grade_label text, p_school_year text, p_starts_on date, p_ends_on date
) returns void language plpgsql security definer set search_path = '' as $$
begin
  if auth.uid() is null or not private.can_manage_class(p_class) then
    raise exception 'not allowed' using errcode = '42501';
  end if;
  update public.classes
     set name = btrim(p_name), grade_label = nullif(btrim(p_grade_label), ''),
         school_year = nullif(btrim(p_school_year), ''), starts_on = p_starts_on, ends_on = p_ends_on
   where id = p_class;
  perform private.audit('classes.update', 'classes', p_class, private.class_school(p_class));
end;
$$;

create function public.set_class_archived(p_class uuid, p_archived boolean)
returns void language plpgsql security definer set search_path = '' as $$
begin
  if auth.uid() is null or not private.can_manage_class(p_class) then
    raise exception 'not allowed' using errcode = '42501';
  end if;
  update public.classes
     set archived_at = case when p_archived then coalesce(archived_at, now()) end
   where id = p_class;
  if p_archived then
    -- Archivierte Klassen nehmen keine Beitritte mehr an.
    update private.access_codes set revoked_at = now()
     where kind = 'class_join' and class_id = p_class and revoked_at is null;
  end if;
  perform private.audit(case when p_archived then 'classes.archive' else 'classes.restore' end,
    'classes', p_class, private.class_school(p_class));
end;
$$;

-- -----------------------------------------------------------------------------
-- Profile: von Lehrkräften angelegte Schülerkonten, Zugangssperre, PIN-Status
-- -----------------------------------------------------------------------------
alter table public.profiles
  add column created_by uuid references public.profiles (id) on delete set null,
  add column access_disabled_at timestamptz,
  add column pin_set_at timestamptz;

-- Selbst registrierte Schüler:innen haben ihre PIN bei der Registrierung gesetzt.
update public.profiles set pin_set_at = created_at where account_kind = 'student';

create or replace function private.handle_new_user() returns trigger
language plpgsql security definer set search_path = '' as $$
declare
  v_kind text := case when new.raw_app_meta_data ->> 'account_kind' = 'student' then 'student' else 'adult' end;
  v_demo boolean := coalesce((new.raw_app_meta_data ->> 'is_demo')::boolean, false);
  v_locale text := case when new.raw_user_meta_data ->> 'locale' = 'en' then 'en' else 'de' end;
  v_signup_role text := new.raw_user_meta_data ->> 'signup_role';
  v_name text := nullif(btrim(coalesce(new.raw_user_meta_data ->> 'display_name', '')), '');
  -- Nur der Server kann app_metadata setzen: Lehrkraft, die das Konto angelegt hat.
  v_created_by uuid := case when v_kind = 'student'
                            then nullif(new.raw_app_meta_data ->> 'created_by', '')::uuid end;
begin
  insert into public.profiles (id, account_kind, display_name, username, locale, is_demo, created_by, pin_set_at)
  values (
    new.id, v_kind, left(v_name, 60),
    case when v_kind = 'student' then new.raw_app_meta_data ->> 'username' end,
    v_locale, v_demo, v_created_by,
    -- Selbstregistrierung setzt die PIN sofort; angelegte Konten erst mit dem Einmalcode.
    case when v_kind = 'student' and v_created_by is null then now() end
  );
  insert into public.user_preferences (user_id) values (new.id);

  if v_kind = 'student' then
    insert into public.user_roles (user_id, role_key) values (new.id, 'student');
  elsif v_signup_role in ('parent', 'private_participant') then
    insert into public.user_roles (user_id, role_key) values (new.id, v_signup_role);
  end if;
  return new;
end;
$$;

-- -----------------------------------------------------------------------------
-- Produkte
-- -----------------------------------------------------------------------------
create table public.products (
  id uuid primary key default gen_random_uuid(),
  key text not null unique check (key ~ '^[a-z0-9_]{2,40}$'),
  -- Mehrsprachig: {"de": "...", "en": "..."}
  title jsonb not null check (jsonb_typeof(title) = 'object' and title ? 'de'),
  description jsonb not null default '{}'::jsonb check (jsonb_typeof(description) = 'object'),
  audience text not null default 'all' check (audience in ('schools', 'private', 'all')),
  default_duration_months integer not null default 12 check (default_duration_months between 1 and 60),
  is_published boolean not null default false,
  sort_order integer not null default 0,
  -- Zuordnung zu einem Ablefy-Produkt; wird erst nach Prüfung der offiziellen
  -- Ablefy-Dokumentation genutzt (Phase 10). Keine erfundenen IDs.
  ablefy_product_ref text check (char_length(ablefy_product_ref) <= 120),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create trigger products_updated_at before update on public.products
  for each row execute function private.set_updated_at();

-- Programmnamen laut Master-Prompt. Englische Titel sind nicht freigegeben und
-- bleiben bis zur Bestätigung deutsch (keine erfundenen Bezeichnungen).
-- Beschreibungen folgen über das CMS. „Resonanz Basics“ nur als Entwurf.
insert into public.products (key, title, audience, is_published, sort_order) values
  ('school_of_joy_de', '{"de": "School of Joy – Deutsch", "en": "School of Joy – Deutsch"}', 'schools', true, 10),
  ('school_of_joy_en', '{"de": "School of Joy – English", "en": "School of Joy – English"}', 'schools', true, 20),
  ('mental_vacation', '{"de": "Mentaler Urlaub", "en": "Mentaler Urlaub"}', 'all', true, 30),
  ('mental_fitness_youth', '{"de": "Mentale Fitness für Jugendliche", "en": "Mentale Fitness für Jugendliche"}', 'all', true, 40),
  ('resonanz_basics', '{"de": "Resonanz Basics", "en": "Resonanz Basics"}', 'all', false, 90);

-- -----------------------------------------------------------------------------
-- Lizenzen
-- -----------------------------------------------------------------------------
create table public.licenses (
  id uuid primary key default gen_random_uuid(),
  product_id uuid not null references public.products (id) on delete restrict,
  -- Inhaber:in: genau eine Person ODER eine Schule; 'pending' = noch nicht
  -- eingelöster Aktivierungscode ohne Inhaber:in.
  user_id uuid references public.profiles (id) on delete cascade,
  school_id uuid references public.schools (id) on delete cascade,
  status text not null default 'active' check (status in ('pending', 'active', 'suspended', 'revoked')),
  starts_at timestamptz not null default now(),
  ends_at timestamptz not null,
  duration_months integer not null default 12 check (duration_months between 1 and 60),
  max_seats integer check (max_seats between 1 and 100000),
  source text not null default 'manual' check (source in ('manual', 'activation_code', 'ablefy')),
  purchase_reference text check (char_length(purchase_reference) <= 120),
  notes text check (char_length(notes) <= 1000),
  is_demo boolean not null default false,
  activated_at timestamptz,
  activated_by uuid references public.profiles (id) on delete set null,
  renewal_count integer not null default 0 check (renewal_count >= 0),
  last_renewed_at timestamptz,
  created_by uuid references public.profiles (id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint licenses_holder check (
    (status = 'pending' and user_id is null and school_id is null)
 or (status <> 'pending' and num_nonnulls(user_id, school_id) = 1)
  ),
  constraint licenses_period check (ends_at > starts_at)
);
create index licenses_user_idx on public.licenses (user_id) where user_id is not null;
create index licenses_school_idx on public.licenses (school_id) where school_id is not null;
create index licenses_ends_idx on public.licenses (ends_at) where status = 'active';
create trigger licenses_updated_at before update on public.licenses
  for each row execute function private.set_updated_at();

create function private.check_license() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if new.user_id is not null then
    perform private.assert_same_demo_scope(new.user_id, new.is_demo);
    if exists (select 1 from public.profiles where id = new.user_id and account_kind = 'student') then
      raise exception 'student accounts cannot hold licenses' using errcode = '23514';
    end if;
  end if;
  if new.school_id is not null and private.school_is_demo(new.school_id) is distinct from new.is_demo then
    raise exception 'demo and real data must not be mixed' using errcode = '42501';
  end if;
  return new;
end;
$$;
create trigger licenses_check before insert or update on public.licenses
  for each row execute function private.check_license();

-- Freischaltung einer Lizenz für eine Klasse (Schalter auf der Produktseite).
create table public.license_class_assignments (
  id uuid primary key default gen_random_uuid(),
  license_id uuid not null references public.licenses (id) on delete cascade,
  class_id uuid not null references public.classes (id) on delete cascade,
  enabled_at timestamptz not null default now(),
  enabled_by uuid references public.profiles (id) on delete set null,
  disabled_at timestamptz,
  disabled_by uuid references public.profiles (id) on delete set null,
  unique (license_id, class_id)
);
create index license_class_assignments_class_idx on public.license_class_assignments (class_id) where disabled_at is null;

create function private.check_license_assignment() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if (select l.is_demo from public.licenses l where l.id = new.license_id)
     is distinct from private.school_is_demo(private.class_school(new.class_id)) then
    raise exception 'demo and real data must not be mixed' using errcode = '42501';
  end if;
  return new;
end;
$$;
create trigger license_class_assignments_check before insert or update on public.license_class_assignments
  for each row execute function private.check_license_assignment();

-- Wirksamer Zustand (Ablauf wird nicht gespeichert, sondern berechnet).
create function private.license_state(p_license public.licenses)
returns text language sql stable set search_path = '' as $$
  select case
    when p_license.status <> 'active' then p_license.status
    when now() < p_license.starts_at then 'scheduled'
    when now() >= p_license.ends_at then 'expired'
    else 'active'
  end
$$;

create function private.license_state_by_id(p_license uuid)
returns text language sql stable security definer set search_path = '' as $$
  select private.license_state(l) from public.licenses l where l.id = p_license
$$;

-- Belegte Plätze: aktive Schüler:innen in nicht archivierten, freigeschalteten Klassen.
create function private.license_seats_used(p_license uuid)
returns integer language sql stable security definer set search_path = '' as $$
  select count(distinct cm.student_id)::integer
    from public.license_class_assignments a
    join public.classes c on c.id = a.class_id and c.archived_at is null
    join public.class_memberships cm on cm.class_id = a.class_id and cm.status = 'active'
   where a.license_id = p_license and a.disabled_at is null
$$;

-- Wirft 'RS409', wenn eine:r weitere:r Schüler:in in der Klasse die Platzgrenze
-- einer dort freigeschalteten Lizenz überschreiten würde.
create function private.assert_class_seats(p_class uuid, p_student uuid)
returns void language plpgsql stable security definer set search_path = '' as $$
declare v_license public.licenses;
begin
  for v_license in
    select l.* from public.license_class_assignments a
      join public.licenses l on l.id = a.license_id
     where a.class_id = p_class and a.disabled_at is null and l.max_seats is not null
  loop
    if private.license_state(v_license) = 'active'
       and not exists (
         select 1 from public.license_class_assignments a2
           join public.classes c2 on c2.id = a2.class_id and c2.archived_at is null
           join public.class_memberships cm on cm.class_id = a2.class_id and cm.status = 'active'
          where a2.license_id = v_license.id and a2.disabled_at is null and cm.student_id = p_student)
       and private.license_seats_used(v_license.id) >= v_license.max_seats then
      raise exception 'license seats exhausted' using errcode = 'RS409';
    end if;
  end loop;
end;
$$;

-- Zugriff auf ein Produkt (für Inhalte ab Phase 5): eigene aktive Lizenz oder
-- aktive Klasse mit freigeschalteter, aktiver Lizenz. Gesperrte Konten: nein.
create function private.has_product_access(p_product uuid, p_user uuid default auth.uid())
returns boolean language sql stable security definer set search_path = '' as $$
  select not exists (select 1 from public.profiles p where p.id = p_user and p.access_disabled_at is not null)
    and (
      exists (
        select 1 from public.licenses l
         where l.product_id = p_product and l.user_id = p_user and private.license_state(l) = 'active')
      or exists (
        select 1 from public.class_memberships cm
          join public.classes c on c.id = cm.class_id and c.archived_at is null
          join public.license_class_assignments a on a.class_id = cm.class_id and a.disabled_at is null
          join public.licenses l on l.id = a.license_id
         where cm.student_id = p_user and cm.status = 'active'
           and l.product_id = p_product and private.license_state(l) = 'active')
    )
$$;

-- Darf p_user die Lizenz für die Klasse freischalten?
create function private.can_use_license_for_class(p_license uuid, p_class uuid, p_user uuid default auth.uid())
returns boolean language sql stable security definer set search_path = '' as $$
  select exists (
    select 1 from public.licenses l
     where l.id = p_license
       and private.license_state(l) = 'active'
       and (
         l.user_id = p_user
         or (l.school_id = private.class_school(p_class) and private.is_school_teacher(l.school_id, p_user))
         or (l.school_id = private.class_school(p_class) and private.has_permission('classes.manage_all', l.school_id, p_user))
         or private.has_permission('licenses.manage', null, p_user)
       )
  )
$$;

-- Erinnerungen vor Ablauf (Versand folgt mit E-Mail/Benachrichtigungen, Phase 10).
create table private.license_reminders (
  license_id uuid not null references public.licenses (id) on delete cascade,
  threshold_days integer not null check (threshold_days in (30, 7)),
  ends_at timestamptz not null,
  created_at timestamptz not null default now(),
  primary key (license_id, threshold_days, ends_at)
);
revoke all on private.license_reminders from public, anon, authenticated;

-- -----------------------------------------------------------------------------
-- Aktivierungscodes für Lizenzen
-- -----------------------------------------------------------------------------
alter table private.access_codes
  add column license_id uuid references public.licenses (id) on delete cascade,
  drop constraint access_code_shape,
  drop constraint access_code_lifetime;
alter table private.access_codes
  drop constraint access_codes_kind_check,
  add constraint access_codes_kind_check
    check (kind in ('class_join', 'student_access', 'parent_link', 'invitation', 'license_activation')),
  add constraint access_code_shape check (
    (kind = 'class_join'         and class_id is not null and student_id is null and role_key is null and license_id is null)
 or (kind = 'student_access'     and student_id is not null and max_uses = 1 and role_key is null and license_id is null)
 or (kind = 'parent_link'        and student_id is not null and max_uses = 1 and role_key is null and license_id is null)
 or (kind = 'invitation'         and role_key is not null and class_id is null and student_id is null and license_id is null)
 or (kind = 'license_activation' and license_id is not null and max_uses = 1 and class_id is null
                                 and student_id is null and role_key is null)
  ),
  -- Aktivierungscodes (z. B. nach Kauf) dürfen bis zu einem Jahr gültig sein.
  add constraint access_code_lifetime check (
    expires_at <= created_at + case when kind = 'license_activation' then interval '366 days' else interval '31 days' end
  );

-- issue_code: zusätzlich mit Lizenzbezug (ersetzt Fassung aus Migration 3).
drop function private.issue_code(text, integer, interval, integer, uuid, uuid, uuid, text, text);
create function private.issue_code(
  p_kind text, p_length integer, p_valid interval, p_max_uses integer,
  p_class uuid default null, p_student uuid default null, p_school uuid default null,
  p_role text default null, p_email text default null, p_license uuid default null
) returns table (code_id uuid, code text, expires_at timestamptz)
language plpgsql security definer set search_path = '' as $$
declare v_code text; v_id uuid; v_exp timestamptz := now() + p_valid;
begin
  loop
    v_code := private.generate_code(p_length);
    begin
      insert into private.access_codes (kind, code_hash, class_id, student_id, school_id, role_key, email,
                                        license_id, max_uses, expires_at, created_by)
      values (p_kind, private.hash_code(p_kind, v_code), p_class, p_student, p_school, p_role, p_email,
              p_license, p_max_uses, v_exp, auth.uid())
      returning id into v_id;
      exit;
    exception when unique_violation then
      -- extrem unwahrscheinlich; neuer Versuch
    end;
  end loop;
  return query select v_id, v_code, v_exp;
end;
$$;
revoke all on function private.issue_code(text, integer, interval, integer, uuid, uuid, uuid, text, text, uuid)
  from public, anon, authenticated;

-- find_valid_code: Aktivierungscodes haben 16 Zeichen.
create or replace function private.find_valid_code(p_kind text, p_code text)
returns private.access_codes language plpgsql security definer set search_path = '' as $$
declare v_row private.access_codes;
begin
  if char_length(private.normalize_code(p_code)) not between 6 and 16 then
    return null;
  end if;
  select * into v_row from private.access_codes c
   where c.code_hash = private.hash_code(p_kind, p_code)
     and c.kind = p_kind
     and c.revoked_at is null
     and c.expires_at > now()
     and c.use_count < c.max_uses
   for update;
  if not found then
    return null;
  end if;
  return v_row;
end;
$$;

-- -----------------------------------------------------------------------------
-- Importprotokoll (ohne Namen: nur Zahlen und Zeilennummern mit Fehlercodes)
-- -----------------------------------------------------------------------------
create table public.student_imports (
  id uuid primary key default gen_random_uuid(),
  class_id uuid not null references public.classes (id) on delete cascade,
  created_by uuid references public.profiles (id) on delete set null,
  source text not null check (source in ('csv', 'xlsx', 'manual')),
  total_rows integer not null check (total_rows between 0 and 500),
  created_count integer not null check (created_count >= 0),
  skipped_count integer not null check (skipped_count >= 0),
  error_count integer not null check (error_count >= 0),
  details jsonb not null default '[]'::jsonb
    check (jsonb_typeof(details) = 'array' and octet_length(details::text) <= 20000),
  created_at timestamptz not null default now()
);
create index student_imports_class_idx on public.student_imports (class_id, created_at desc);

-- -----------------------------------------------------------------------------
-- Beitrittsbestätigung mit Platzprüfung (ersetzt Fassung aus Migration 2)
-- -----------------------------------------------------------------------------
create or replace function public.decide_join_request(p_membership uuid, p_approve boolean)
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
  if not private.can_manage_class(v_row.class_id) then
    raise exception 'not allowed' using errcode = '42501';
  end if;
  if v_row.status <> 'pending' then
    raise exception 'request already decided' using errcode = '55000';
  end if;
  if p_approve then
    perform private.assert_class_seats(v_row.class_id, v_row.student_id);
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

-- -----------------------------------------------------------------------------
-- Klassen übernehmen und löschen
-- -----------------------------------------------------------------------------
-- Übernahme in ein neues Schuljahr: neue Klasse mit denselben Lehrkräften und
-- aktiven Schüler:innen und weiterhin gültigen Produktfreischaltungen; die alte
-- Klasse wird archiviert. Check-ins o. Ä. hängen nicht an Klassen.
create function public.transfer_class(p_class uuid, p_name text, p_school_year text)
returns uuid language plpgsql security definer set search_path = '' as $$
declare v_old public.classes; v_id uuid;
begin
  select * into v_old from public.classes where id = p_class;
  if not found or auth.uid() is null or not private.can_manage_class(p_class) then
    raise exception 'not allowed' using errcode = '42501';
  end if;
  insert into public.classes (school_id, name, grade_label, school_year, created_by)
  values (v_old.school_id, btrim(p_name), v_old.grade_label, nullif(btrim(p_school_year), ''), auth.uid())
  returning id into v_id;

  insert into public.class_teachers (class_id, teacher_id, is_owner)
  select v_id, ct.teacher_id, ct.is_owner
    from public.class_teachers ct
   where ct.class_id = p_class and private.is_school_teacher(v_old.school_id, ct.teacher_id);
  if not exists (select 1 from public.class_teachers where class_id = v_id and teacher_id = auth.uid())
     and private.is_school_teacher(v_old.school_id) then
    insert into public.class_teachers (class_id, teacher_id, is_owner) values (v_id, auth.uid(), true);
  end if;

  insert into public.class_memberships (class_id, student_id, status, decided_at, decided_by)
  select v_id, cm.student_id, 'active', now(), auth.uid()
    from public.class_memberships cm
    join public.profiles p on p.id = cm.student_id
   where cm.class_id = p_class and cm.status = 'active';

  -- Alte Klasse zuerst archivieren, damit Plätze nicht doppelt zählen.
  update public.classes set archived_at = coalesce(archived_at, now()) where id = p_class;
  update private.access_codes set revoked_at = now()
   where kind = 'class_join' and class_id = p_class and revoked_at is null;

  insert into public.license_class_assignments (license_id, class_id, enabled_by)
  select a.license_id, v_id, auth.uid()
    from public.license_class_assignments a
    join public.licenses l on l.id = a.license_id
   where a.class_id = p_class and a.disabled_at is null and private.license_state(l) = 'active';

  perform private.audit('classes.transfer', 'classes', v_id, v_old.school_id, jsonb_build_object('from_class', p_class));
  return v_id;
end;
$$;

-- Endgültiges Löschen: nur archivierte Klassen, nur Klassenleitung (Owner) oder
-- Schulverwaltung, mit Eingabe des Klassennamens als Sicherheitsbestätigung.
-- Schülerkonten bleiben bestehen (sie können weiteren Klassen angehören).
create function public.delete_class(p_class uuid, p_confirm_name text)
returns void language plpgsql security definer set search_path = '' as $$
declare v_class public.classes; v_members integer;
begin
  select * into v_class from public.classes where id = p_class for update;
  if not found or auth.uid() is null or not (
    exists (select 1 from public.class_teachers ct
             where ct.class_id = p_class and ct.teacher_id = auth.uid() and ct.is_owner
               and private.is_school_teacher(v_class.school_id))
    or private.has_permission('classes.manage_all', v_class.school_id)
  ) then
    raise exception 'not allowed' using errcode = '42501';
  end if;
  if v_class.archived_at is null then
    raise exception 'class must be archived first' using errcode = '55000';
  end if;
  if btrim(coalesce(p_confirm_name, '')) <> v_class.name then
    raise exception 'confirmation does not match' using errcode = '22023';
  end if;
  select count(*) into v_members from public.class_memberships where class_id = p_class;
  delete from public.classes where id = p_class;
  perform private.audit('classes.delete', 'classes', p_class, v_class.school_id,
    jsonb_build_object('memberships', v_members, 'school_year', v_class.school_year));
end;
$$;

-- -----------------------------------------------------------------------------
-- Schülerverwaltung
-- -----------------------------------------------------------------------------
-- Prüft vor dem Anlegen eines Kontos (Next.js-Server), ob die Person Schüler:innen
-- in diese Klasse aufnehmen darf, und liefert den Demo-Status der Schule.
create function public.can_add_students(p_class uuid)
returns jsonb language plpgsql stable security definer set search_path = '' as $$
declare v_class public.classes;
begin
  select * into v_class from public.classes where id = p_class;
  if not found or auth.uid() is null or not private.can_manage_class(p_class) or v_class.archived_at is not null then
    return jsonb_build_object('ok', false);
  end if;
  return jsonb_build_object('ok', true, 'is_demo', private.school_is_demo(v_class.school_id));
end;
$$;

-- Nimmt ein soeben vom Server für diese Lehrkraft angelegtes Schülerkonto in die
-- Klasse auf (aktiv, ohne Beitrittsanfrage).
create function public.enroll_created_student(p_class uuid, p_student uuid)
returns uuid language plpgsql security definer set search_path = '' as $$
declare v_profile public.profiles; v_school uuid := private.class_school(p_class); v_id uuid;
begin
  if auth.uid() is null or v_school is null or not private.can_manage_class(p_class) then
    raise exception 'not allowed' using errcode = '42501';
  end if;
  if exists (select 1 from public.classes where id = p_class and archived_at is not null) then
    raise exception 'class is archived' using errcode = '55000';
  end if;
  select * into v_profile from public.profiles where id = p_student;
  if not found or v_profile.account_kind <> 'student' or v_profile.created_by is distinct from auth.uid()
     or v_profile.created_at < now() - interval '1 hour'
     or exists (select 1 from public.class_memberships where student_id = p_student) then
    raise exception 'not allowed' using errcode = '42501';
  end if;
  perform private.assert_class_seats(p_class, p_student);
  insert into public.class_memberships (class_id, student_id, status, decided_at, decided_by)
  values (p_class, p_student, 'active', now(), auth.uid())
  returning id into v_id;
  insert into public.school_memberships (school_id, user_id, member_role)
  values (v_school, p_student, 'student')
  on conflict (school_id, user_id, member_role) do update set status = 'active';
  perform private.audit('students.create', 'class_memberships', v_id, v_school, jsonb_build_object('class_id', p_class));
  return v_id;
end;
$$;

-- Darf die Person den Zugang dieser Schülerin/dieses Schülers verwalten?
create function private.can_manage_student(p_student uuid, p_user uuid default auth.uid())
returns boolean language sql stable security definer set search_path = '' as $$
  select exists (
    select 1 from public.class_memberships cm
     where cm.student_id = p_student and cm.status = 'active'
       and private.can_manage_class(cm.class_id, p_user)
  )
$$;

-- Zugang sperren/entsperren. Der Next.js-Server sperrt zusätzlich die Anmeldung
-- in Supabase Auth (ban), damit bestehende Sitzungen nicht verlängert werden.
create function public.set_student_access(p_student uuid, p_enabled boolean)
returns void language plpgsql security definer set search_path = '' as $$
begin
  if auth.uid() is null or not private.can_manage_student(p_student) then
    raise exception 'not allowed' using errcode = '42501';
  end if;
  update public.profiles
     set access_disabled_at = case when p_enabled then null else coalesce(access_disabled_at, now()) end
   where id = p_student and account_kind = 'student';
  if not p_enabled then
    update private.access_codes set revoked_at = now()
     where kind = 'student_access' and student_id = p_student and revoked_at is null and use_count = 0;
  end if;
  perform private.audit(case when p_enabled then 'students.access_enabled' else 'students.access_disabled' end,
    'profiles', p_student, null);
end;
$$;

-- In eine andere berechtigte Klasse derselben Schule verschieben.
create function public.move_student(p_membership uuid, p_target_class uuid)
returns uuid language plpgsql security definer set search_path = '' as $$
declare v_row public.class_memberships; v_school uuid; v_id uuid;
begin
  select * into v_row from public.class_memberships where id = p_membership for update;
  if not found or auth.uid() is null or v_row.status <> 'active'
     or not private.can_manage_class(v_row.class_id) or not private.can_manage_class(p_target_class) then
    raise exception 'not allowed' using errcode = '42501';
  end if;
  v_school := private.class_school(v_row.class_id);
  if v_row.class_id = p_target_class or private.class_school(p_target_class) <> v_school then
    raise exception 'invalid target class' using errcode = '22023';
  end if;
  if exists (select 1 from public.classes where id = p_target_class and archived_at is not null) then
    raise exception 'class is archived' using errcode = '55000';
  end if;
  update public.class_memberships set status = 'removed', decided_at = now(), decided_by = auth.uid()
   where id = p_membership;
  perform private.assert_class_seats(p_target_class, v_row.student_id);
  insert into public.class_memberships (class_id, student_id, status, decided_at, decided_by)
  values (p_target_class, v_row.student_id, 'active', now(), auth.uid())
  on conflict (class_id, student_id)
  do update set status = 'active', decided_at = now(), decided_by = auth.uid()
  returning id into v_id;
  perform private.audit('students.move', 'class_memberships', v_id, v_school,
    jsonb_build_object('from_class', v_row.class_id, 'to_class', p_target_class));
  return v_id;
end;
$$;

-- Schülerliste für Lehrkräfte: nur Stammdaten und Zugangsstatus – keine
-- Check-ins, Reflexionen oder emotionalen Zustände. p_class null = alle Klassen.
create function public.list_students(p_class uuid default null)
returns table (
  membership_id uuid, class_id uuid, class_name text, student_id uuid, display_name text, username text,
  joined_at timestamptz, access_state text, code_expires_at timestamptz
) language plpgsql stable security definer set search_path = '' as $$
begin
  if auth.uid() is null or (p_class is not null and not private.can_manage_class(p_class)) then
    raise exception 'not allowed' using errcode = '42501';
  end if;
  return query
    select cm.id, c.id, c.name, p.id, p.display_name, p.username::text,
           coalesce(cm.decided_at, cm.requested_at),
           case
             when p.access_disabled_at is not null then 'disabled'
             when oc.expires_at is not null then 'code_open'
             when p.pin_set_at is null then 'no_access'
             else 'active'
           end,
           oc.expires_at
      from public.class_memberships cm
      join public.classes c on c.id = cm.class_id
      join public.profiles p on p.id = cm.student_id
      left join lateral (
        select max(ac.expires_at) as expires_at from private.access_codes ac
         where ac.kind = 'student_access' and ac.student_id = p.id and ac.revoked_at is null
           and ac.use_count = 0 and ac.expires_at > now()
      ) oc on true
     where cm.status = 'active'
       and (case when p_class is null
                 then c.archived_at is null and private.is_class_teacher(c.id)
                 else c.id = p_class end)
     order by c.name, lower(coalesce(p.display_name, p.username::text));
end;
$$;

-- Einmalcode (ersetzt Fassung aus Migration 3): auch Schulverwaltung, nicht für gesperrte Konten.
create or replace function public.create_student_access_code(p_student uuid, p_valid_hours integer default 72)
returns table (code_id uuid, code text, expires_at timestamptz)
language plpgsql security definer set search_path = '' as $$
begin
  if auth.uid() is null or not private.can_manage_student(p_student) then
    raise exception 'not allowed' using errcode = '42501';
  end if;
  if p_valid_hours not between 1 and 24 * 7 then
    raise exception 'invalid code settings' using errcode = '22023';
  end if;
  if exists (select 1 from public.profiles where id = p_student and access_disabled_at is not null) then
    raise exception 'access disabled' using errcode = '55000';
  end if;
  update private.access_codes set revoked_at = now()
   where kind = 'student_access' and student_id = p_student and revoked_at is null and use_count = 0;
  perform private.audit('codes.student_access_create', 'profiles', p_student, null, '{}'::jsonb);
  return query select * from private.issue_code('student_access', 10, make_interval(hours => p_valid_hours), 1,
    null, p_student);
end;
$$;

-- Mehrere Einmalcodes auf einmal (z. B. für die ganze Klasse). Gesperrte Konten
-- werden übersprungen. Klartext nur in dieser Antwort.
create function public.create_student_access_codes(p_class uuid, p_students uuid[], p_valid_hours integer default 72)
returns table (student_id uuid, code text, expires_at timestamptz)
language plpgsql security definer set search_path = '' as $$
declare v_student uuid;
begin
  if auth.uid() is null or not private.can_manage_class(p_class) then
    raise exception 'not allowed' using errcode = '42501';
  end if;
  if coalesce(cardinality(p_students), 0) not between 1 and 500 or p_valid_hours not between 1 and 24 * 7 then
    raise exception 'invalid code settings' using errcode = '22023';
  end if;
  for v_student in
    select distinct s from unnest(p_students) s
      join public.class_memberships cm on cm.student_id = s and cm.class_id = p_class and cm.status = 'active'
      join public.profiles p on p.id = s and p.access_disabled_at is null
  loop
    update private.access_codes ac set revoked_at = now()
     where ac.kind = 'student_access' and ac.student_id = v_student and ac.revoked_at is null and ac.use_count = 0;
    return query select v_student, i.code, i.expires_at
      from private.issue_code('student_access', 10, make_interval(hours => p_valid_hours), 1, null, v_student) i;
  end loop;
  perform private.audit('codes.student_access_batch', 'classes', p_class, private.class_school(p_class),
    jsonb_build_object('count', cardinality(p_students)));
end;
$$;

-- Einlösen (ersetzt Fassung aus Migration 3): gesperrte Konten nicht; setzt PIN-Status.
create or replace function public.consume_student_access_code(p_code text, p_client_key text)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare v_code private.access_codes; v_profile public.profiles;
begin
  if not private.hit_rate_limit('student_code', p_client_key, 10, 900) then
    return private.fail('rate_limited');
  end if;
  v_code := private.find_valid_code('student_access', p_code);
  if v_code.id is null then
    return private.fail('invalid');
  end if;
  select * into v_profile from public.profiles where id = v_code.student_id;
  if v_profile.access_disabled_at is not null then
    return private.fail('invalid');
  end if;
  perform private.mark_code_used(v_code.id, v_code.student_id);
  update public.profiles set pin_set_at = now() where id = v_code.student_id;
  return jsonb_build_object('ok', true, 'student_id', v_code.student_id, 'username', v_profile.username);
end;
$$;

create function public.log_student_import(
  p_class uuid, p_source text, p_total integer, p_created integer, p_skipped integer, p_errors integer,
  p_details jsonb default '[]'::jsonb
) returns uuid language plpgsql security definer set search_path = '' as $$
declare v_id uuid;
begin
  if auth.uid() is null or not private.can_manage_class(p_class) then
    raise exception 'not allowed' using errcode = '42501';
  end if;
  insert into public.student_imports (class_id, created_by, source, total_rows, created_count, skipped_count,
                                      error_count, details)
  values (p_class, auth.uid(), p_source, p_total, p_created, p_skipped, p_errors, coalesce(p_details, '[]'::jsonb))
  returning id into v_id;
  perform private.audit('students.import', 'student_imports', v_id, private.class_school(p_class),
    jsonb_build_object('created', p_created, 'errors', p_errors));
  return v_id;
end;
$$;

-- -----------------------------------------------------------------------------
-- Lizenz-RPCs (Administration)
-- -----------------------------------------------------------------------------
create function public.admin_create_license(
  p_product uuid, p_user uuid default null, p_school uuid default null,
  p_starts_at timestamptz default now(), p_duration_months integer default 12,
  p_max_seats integer default null, p_purchase_reference text default null, p_notes text default null
) returns uuid language plpgsql security definer set search_path = '' as $$
declare v_id uuid; v_demo boolean;
begin
  if auth.uid() is null or not private.has_permission('licenses.manage') then
    raise exception 'not allowed' using errcode = '42501';
  end if;
  if num_nonnulls(p_user, p_school) <> 1 or p_duration_months not between 1 and 60 then
    raise exception 'invalid license settings' using errcode = '22023';
  end if;
  v_demo := coalesce(case when p_user is not null then private.is_demo_user(p_user) else private.school_is_demo(p_school) end, false);
  insert into public.licenses (product_id, user_id, school_id, status, starts_at, ends_at, duration_months, max_seats,
                               source, purchase_reference, notes, is_demo, activated_at, activated_by, created_by)
  values (p_product, p_user, p_school, 'active', coalesce(p_starts_at, now()),
          coalesce(p_starts_at, now()) + make_interval(months => p_duration_months), p_duration_months, p_max_seats,
          'manual', nullif(btrim(p_purchase_reference), ''), nullif(btrim(p_notes), ''), v_demo, now(), auth.uid(),
          auth.uid())
  returning id into v_id;
  perform private.audit('licenses.create', 'licenses', v_id, p_school,
    jsonb_build_object('product_id', p_product, 'months', p_duration_months, 'max_seats', p_max_seats));
  return v_id;
end;
$$;

-- Erzeugt p_count Aktivierungscodes mit je einer vorbereiteten Lizenz.
create function public.admin_create_license_codes(
  p_product uuid, p_count integer default 1, p_duration_months integer default 12,
  p_max_seats integer default null, p_valid_days integer default 90,
  p_purchase_reference text default null, p_is_demo boolean default false
) returns table (license_id uuid, code text, expires_at timestamptz)
language plpgsql security definer set search_path = '' as $$
declare v_license uuid;
begin
  if auth.uid() is null or not private.has_permission('licenses.manage') then
    raise exception 'not allowed' using errcode = '42501';
  end if;
  if p_count not between 1 and 100 or p_duration_months not between 1 and 60 or p_valid_days not between 1 and 365 then
    raise exception 'invalid license settings' using errcode = '22023';
  end if;
  if not exists (select 1 from public.products where id = p_product) then
    raise exception 'unknown product' using errcode = '22023';
  end if;
  for i in 1 .. p_count loop
    insert into public.licenses (product_id, status, starts_at, ends_at, duration_months, max_seats, source,
                                 purchase_reference, is_demo, created_by)
    values (p_product, 'pending', now(), now() + make_interval(months => p_duration_months), p_duration_months,
            p_max_seats, 'activation_code', nullif(btrim(p_purchase_reference), ''), p_is_demo, auth.uid())
    returning id into v_license;
    return query select v_license, i2.code, i2.expires_at
      from private.issue_code('license_activation', 16, make_interval(days => p_valid_days), 1,
                              null, null, null, null, null, v_license) i2;
  end loop;
  perform private.audit('licenses.codes_create', 'products', p_product, null,
    jsonb_build_object('count', p_count, 'months', p_duration_months));
end;
$$;

create function public.admin_update_license(
  p_license uuid, p_status text, p_ends_at timestamptz, p_max_seats integer, p_notes text
) returns void language plpgsql security definer set search_path = '' as $$
declare v_old public.licenses;
begin
  if auth.uid() is null or not private.has_permission('licenses.manage') then
    raise exception 'not allowed' using errcode = '42501';
  end if;
  select * into v_old from public.licenses where id = p_license for update;
  if not found then
    raise exception 'not allowed' using errcode = '42501';
  end if;
  if (v_old.status = 'pending') <> (p_status = 'pending')
     or p_status not in ('pending', 'active', 'suspended', 'revoked') then
    raise exception 'invalid license status' using errcode = '22023';
  end if;
  update public.licenses
     set status = p_status, ends_at = p_ends_at, max_seats = p_max_seats, notes = nullif(btrim(p_notes), '')
   where id = p_license;
  if p_status = 'revoked' then
    update private.access_codes set revoked_at = now()
     where kind = 'license_activation' and license_id = p_license and revoked_at is null;
  end if;
  perform private.audit('licenses.update', 'licenses', p_license, v_old.school_id, jsonb_build_object(
    'status', jsonb_build_array(v_old.status, p_status),
    'ends_at', jsonb_build_array(v_old.ends_at, p_ends_at),
    'max_seats', jsonb_build_array(v_old.max_seats, p_max_seats)));
end;
$$;

create function public.admin_renew_license(p_license uuid, p_months integer default null)
returns timestamptz language plpgsql security definer set search_path = '' as $$
declare v_old public.licenses; v_end timestamptz;
begin
  if auth.uid() is null or not private.has_permission('licenses.manage') then
    raise exception 'not allowed' using errcode = '42501';
  end if;
  select * into v_old from public.licenses where id = p_license for update;
  if not found or v_old.status in ('pending', 'revoked') then
    raise exception 'license cannot be renewed' using errcode = '55000';
  end if;
  if coalesce(p_months, v_old.duration_months) not between 1 and 60 then
    raise exception 'invalid license settings' using errcode = '22023';
  end if;
  v_end := greatest(v_old.ends_at, now()) + make_interval(months => coalesce(p_months, v_old.duration_months));
  update public.licenses
     set ends_at = v_end, renewal_count = renewal_count + 1, last_renewed_at = now()
   where id = p_license;
  perform private.audit('licenses.renew', 'licenses', p_license, v_old.school_id,
    jsonb_build_object('ends_at', v_end));
  return v_end;
end;
$$;

-- Konto per E-Mail finden (Lizenz einer Person zuweisen). Nur Stammdaten.
create function public.admin_find_user(p_email text)
returns table (id uuid, display_name text, account_kind text, is_demo boolean)
language plpgsql stable security definer set search_path = '' as $$
begin
  if auth.uid() is null or not (private.has_permission('licenses.manage') or private.has_permission('users.read')) then
    raise exception 'not allowed' using errcode = '42501';
  end if;
  return query
    select p.id, p.display_name, p.account_kind, p.is_demo
      from auth.users u join public.profiles p on p.id = u.id
     where lower(u.email) = lower(btrim(p_email)) and p.account_kind = 'adult'
     limit 1;
end;
$$;

-- -----------------------------------------------------------------------------
-- Lizenzcode einlösen (Lehrkräfte, Eltern, private Teilnehmer:innen)
-- -----------------------------------------------------------------------------
create function public.redeem_license_code(p_code text)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare v_code private.access_codes; v_license public.licenses; v_profile public.profiles; v_key text;
begin
  if auth.uid() is null then
    return private.fail('not_authenticated');
  end if;
  if not private.hit_rate_limit('license_code', auth.uid()::text, 5, 3600) then
    return private.fail('rate_limited');
  end if;
  select * into v_profile from public.profiles where id = auth.uid();
  if v_profile.account_kind = 'student' then
    return private.fail('not_allowed');
  end if;
  v_code := private.find_valid_code('license_activation', p_code);
  if v_code.id is null then
    return private.fail('invalid');
  end if;
  select * into v_license from public.licenses where id = v_code.license_id and status = 'pending' for update;
  if not found or v_license.is_demo is distinct from v_profile.is_demo then
    return private.fail('invalid');
  end if;
  update public.licenses
     set user_id = auth.uid(), status = 'active', starts_at = now(),
         ends_at = now() + make_interval(months => duration_months),
         activated_at = now(), activated_by = auth.uid()
   where id = v_license.id;
  perform private.mark_code_used(v_code.id, auth.uid());
  select key into v_key from public.products where id = v_license.product_id;
  perform private.audit('licenses.redeem', 'licenses', v_license.id, null, jsonb_build_object('product', v_key));
  return jsonb_build_object('ok', true, 'license_id', v_license.id, 'product_key', v_key);
end;
$$;

-- -----------------------------------------------------------------------------
-- Produktfreischaltung je Klasse (Lehrkräfte)
-- -----------------------------------------------------------------------------
create function public.set_class_product(p_class uuid, p_license uuid, p_enabled boolean)
returns void language plpgsql security definer set search_path = '' as $$
declare v_license public.licenses; v_new integer;
begin
  if auth.uid() is null or not private.can_manage_class(p_class) then
    raise exception 'not allowed' using errcode = '42501';
  end if;
  select * into v_license from public.licenses where id = p_license;
  if not found then
    raise exception 'not allowed' using errcode = '42501';
  end if;
  if not p_enabled then
    update public.license_class_assignments set disabled_at = now(), disabled_by = auth.uid()
     where license_id = p_license and class_id = p_class and disabled_at is null;
    perform private.audit('licenses.class_disable', 'license_class_assignments', p_license,
      private.class_school(p_class), jsonb_build_object('class_id', p_class));
    return;
  end if;
  -- Nicht erworbene Produkte dürfen nicht ohne gültige Lizenz aktiviert werden.
  if not private.can_use_license_for_class(p_license, p_class) then
    raise exception 'license not usable' using errcode = '42501';
  end if;
  if exists (select 1 from public.classes where id = p_class and archived_at is not null) then
    raise exception 'class is archived' using errcode = '55000';
  end if;
  if exists (
    select 1 from public.license_class_assignments a join public.licenses l on l.id = a.license_id
     where a.class_id = p_class and a.disabled_at is null and l.product_id = v_license.product_id and l.id <> p_license
  ) then
    raise exception 'product already enabled for class' using errcode = 'RS410';
  end if;
  if v_license.max_seats is not null then
    select count(*) into v_new from public.class_memberships cm
     where cm.class_id = p_class and cm.status = 'active'
       and not exists (
         select 1 from public.license_class_assignments a2
           join public.classes c2 on c2.id = a2.class_id and c2.archived_at is null
           join public.class_memberships cm2 on cm2.class_id = a2.class_id and cm2.status = 'active'
          where a2.license_id = p_license and a2.disabled_at is null and cm2.student_id = cm.student_id);
    if private.license_seats_used(p_license) + v_new > v_license.max_seats then
      raise exception 'license seats exhausted' using errcode = 'RS409';
    end if;
  end if;
  insert into public.license_class_assignments (license_id, class_id, enabled_by)
  values (p_license, p_class, auth.uid())
  on conflict (license_id, class_id)
  do update set enabled_at = now(), enabled_by = auth.uid(), disabled_at = null, disabled_by = null;
  perform private.audit('licenses.class_enable', 'license_class_assignments', p_license,
    private.class_school(p_class), jsonb_build_object('class_id', p_class));
end;
$$;

-- Produkte, die für eine Klasse infrage kommen: eigene Lizenzen, Schullizenzen
-- der Klassenschule und bereits freigeschaltete Lizenzen.
create function public.list_class_products(p_class uuid)
returns table (
  license_id uuid, product_id uuid, product_key text, product_title jsonb, holder text, state text,
  starts_at timestamptz, ends_at timestamptz, max_seats integer, seats_used integer,
  enabled boolean, enabled_at timestamptz
) language plpgsql stable security definer set search_path = '' as $$
declare v_school uuid := private.class_school(p_class);
begin
  if auth.uid() is null or v_school is null or not private.can_manage_class(p_class) then
    raise exception 'not allowed' using errcode = '42501';
  end if;
  return query
    select l.id, p.id, p.key, p.title,
           case when l.school_id is not null then 'school' else 'user' end,
           private.license_state(l), l.starts_at, l.ends_at, l.max_seats, private.license_seats_used(l.id),
           (a.id is not null and a.disabled_at is null), case when a.disabled_at is null then a.enabled_at end
      from public.licenses l
      join public.products p on p.id = l.product_id
      left join public.license_class_assignments a on a.license_id = l.id and a.class_id = p_class
     where l.status <> 'pending'
       and ((a.id is not null and a.disabled_at is null)
            or (l.status <> 'revoked' and (l.user_id = auth.uid() or l.school_id = v_school)))
     order by p.sort_order, l.ends_at desc;
end;
$$;

-- Nur Server (Cron, Phase 10): fällige Ablauferinnerungen einsammeln und vormerken.
create function public.collect_license_reminders()
returns table (license_id uuid, product_key text, user_id uuid, school_id uuid, ends_at timestamptz, threshold_days integer)
language plpgsql security definer set search_path = '' as $$
begin
  return query
    with due as (
      select l.id, p.key, l.user_id, l.school_id, l.ends_at,
             case when l.ends_at <= now() + interval '7 days' then 7 else 30 end as threshold
        from public.licenses l join public.products p on p.id = l.product_id
       where l.status = 'active' and l.ends_at > now() and l.ends_at <= now() + interval '30 days'
    ), inserted as (
      insert into private.license_reminders (license_id, threshold_days, ends_at)
      select d.id, d.threshold, d.ends_at from due d
      on conflict do nothing
      returning private.license_reminders.license_id, private.license_reminders.threshold_days
    )
    select d.id, d.key, d.user_id, d.school_id, d.ends_at, d.threshold
      from due d join inserted i on i.license_id = d.id and i.threshold_days = d.threshold;
end;
$$;

-- Übersicht mit berechnetem Zustand und Platzbelegung (RLS der Basistabellen gilt).
create view public.license_overview with (security_invoker = true) as
select l.id, l.product_id, p.key as product_key, p.title as product_title, l.user_id, l.school_id,
       l.status, private.license_state(l) as state, l.starts_at, l.ends_at, l.duration_months, l.max_seats,
       private.license_seats_used(l.id) as seats_used, l.source, l.purchase_reference, l.notes, l.is_demo,
       l.activated_at, l.renewal_count, l.last_renewed_at, l.created_at
  from public.licenses l
  join public.products p on p.id = l.product_id;

-- -----------------------------------------------------------------------------
-- RLS
-- -----------------------------------------------------------------------------
alter table public.products enable row level security;
alter table public.licenses enable row level security;
alter table public.license_class_assignments enable row level security;
alter table public.student_imports enable row level security;

revoke all on public.products, public.licenses, public.license_class_assignments, public.student_imports,
  public.license_overview from anon;
revoke insert, update, delete, truncate on public.products, public.licenses, public.license_class_assignments,
  public.student_imports from authenticated;
revoke insert, update, delete, truncate on public.license_overview from authenticated;

create policy "products visible" on public.products for select to authenticated
  using (
    is_published
    or (select private.has_permission('content.manage'))
    or (select private.has_permission('licenses.manage'))
  );

create policy "licenses visible" on public.licenses for select to authenticated
  using (
    user_id = (select auth.uid())
    or (select private.has_permission('licenses.manage'))
    or (school_id is not null and (
          private.is_school_teacher(school_id)
          or private.has_permission('schools.manage', school_id)))
  );

create policy "license assignments visible" on public.license_class_assignments for select to authenticated
  using (
    (select private.has_permission('licenses.manage'))
    or private.can_manage_class(class_id)
    or exists (select 1 from public.licenses l where l.id = license_id and l.user_id = (select auth.uid()))
  );

create policy "imports visible" on public.student_imports for select to authenticated
  using (created_by = (select auth.uid()) or private.can_manage_class(class_id));

-- -----------------------------------------------------------------------------
-- Funktionsrechte
-- -----------------------------------------------------------------------------
revoke all on function private.check_license(), private.check_license_assignment(),
  private.assert_class_seats(uuid, uuid)
  from public, anon, authenticated;
revoke all on function private.can_manage_class(uuid, uuid), private.can_manage_student(uuid, uuid),
  private.license_state(public.licenses), private.license_state_by_id(uuid), private.license_seats_used(uuid),
  private.has_product_access(uuid, uuid), private.can_use_license_for_class(uuid, uuid, uuid)
  from public, anon;
grant execute on function private.can_manage_class(uuid, uuid), private.can_manage_student(uuid, uuid),
  private.license_state(public.licenses), private.license_state_by_id(uuid), private.license_seats_used(uuid),
  private.has_product_access(uuid, uuid), private.can_use_license_for_class(uuid, uuid, uuid)
  to authenticated, service_role;

revoke all on function
  public.admin_create_school(text, text, boolean, text, text, text, text),
  public.update_school(uuid, text, text, text, text, text, text, boolean),
  public.create_class(uuid, text, text, text, date, date),
  public.update_class(uuid, text, text, text, date, date),
  public.set_class_archived(uuid, boolean), public.transfer_class(uuid, text, text),
  public.delete_class(uuid, text), public.can_add_students(uuid), public.enroll_created_student(uuid, uuid),
  public.set_student_access(uuid, boolean), public.move_student(uuid, uuid), public.list_students(uuid),
  public.create_student_access_codes(uuid, uuid[], integer),
  public.log_student_import(uuid, text, integer, integer, integer, integer, jsonb),
  public.admin_create_license(uuid, uuid, uuid, timestamptz, integer, integer, text, text),
  public.admin_create_license_codes(uuid, integer, integer, integer, integer, text, boolean),
  public.admin_update_license(uuid, text, timestamptz, integer, text),
  public.admin_renew_license(uuid, integer), public.admin_find_user(text), public.redeem_license_code(text),
  public.set_class_product(uuid, uuid, boolean), public.list_class_products(uuid),
  public.collect_license_reminders()
  from public, anon, authenticated;

grant execute on function
  public.admin_create_school(text, text, boolean, text, text, text, text),
  public.update_school(uuid, text, text, text, text, text, text, boolean),
  public.create_class(uuid, text, text, text, date, date),
  public.update_class(uuid, text, text, text, date, date),
  public.set_class_archived(uuid, boolean), public.transfer_class(uuid, text, text),
  public.delete_class(uuid, text), public.can_add_students(uuid), public.enroll_created_student(uuid, uuid),
  public.set_student_access(uuid, boolean), public.move_student(uuid, uuid), public.list_students(uuid),
  public.create_student_access_codes(uuid, uuid[], integer),
  public.log_student_import(uuid, text, integer, integer, integer, integer, jsonb),
  public.admin_create_license(uuid, uuid, uuid, timestamptz, integer, integer, text, text),
  public.admin_create_license_codes(uuid, integer, integer, integer, integer, text, boolean),
  public.admin_update_license(uuid, text, timestamptz, integer, text),
  public.admin_renew_license(uuid, integer), public.admin_find_user(text), public.redeem_license_code(text),
  public.set_class_product(uuid, uuid, boolean), public.list_class_products(uuid)
  to authenticated;

grant execute on function public.collect_license_reminders() to service_role;
