-- =============================================================================
-- RESO – Migration 1: Grundlagen
-- Rollen & Berechtigungen, Profile, Einstellungen, Ziele, Einwilligungen,
-- App-Einstellungen, Audit-Log, Rate-Limits, Hilfsfunktionen für RLS.
--
-- Grundsätze
-- * Jede Tabelle in public hat RLS aktiv. anon erhält keinerlei Tabellenrechte.
-- * Rollen werden nie direkt von Nutzer:innen geschrieben (keine Insert/Update-
--   Rechte auf user_roles), sondern nur über geprüfte SECURITY-DEFINER-Funktionen.
-- * SECURITY-DEFINER-Funktionen: search_path = '' und voll qualifizierte Namen.
-- * Interne Tabellen und Hilfsfunktionen liegen im Schema "private", das von
--   der Data-API (PostgREST) nicht ausgeliefert wird.
-- =============================================================================

-- Erweiterungen, die ein neues Supabase-Projekt nicht von selbst aktiviert
-- (pgcrypto ist dort standardmäßig im Schema "extensions" vorhanden).
create extension if not exists pgcrypto with schema extensions;
create extension if not exists citext with schema extensions;

create schema if not exists private;
revoke all on schema private from public, anon;
grant usage on schema private to authenticated, service_role;

-- -----------------------------------------------------------------------------
-- Allgemeine Hilfsfunktionen
-- -----------------------------------------------------------------------------
create function private.set_updated_at() returns trigger
language plpgsql set search_path = '' as $$
begin
  new.updated_at := now();
  return new;
end;
$$;

-- -----------------------------------------------------------------------------
-- Rollen und Berechtigungen (Konfiguration, keine Personendaten)
-- -----------------------------------------------------------------------------
create table public.roles (
  key text primary key check (key ~ '^[a-z_]{3,40}$'),
  is_admin boolean not null default false,
  school_scoped boolean not null default false,
  description text not null
);

create table public.permissions (
  key text primary key check (key ~ '^[a-z_]+\.[a-z_]+$'),
  description text not null
);

create table public.role_permissions (
  role_key text not null references public.roles (key) on delete cascade,
  permission_key text not null references public.permissions (key) on delete cascade,
  primary key (role_key, permission_key)
);

insert into public.roles (key, is_admin, school_scoped, description) values
  ('student',             false, false, 'Schüler:in'),
  ('teacher',             false, false, 'Lehrkraft'),
  ('parent',              false, false, 'Elternteil / Erziehungsberechtigte:r'),
  ('private_participant', false, false, 'Private:r Teilnehmer:in'),
  ('super_admin',         true,  false, 'Gesamtverantwortliche Administration'),
  ('content_manager',     true,  false, 'Inhaltsverwaltung'),
  ('support',             true,  false, 'Support (nur Stammdaten, keine privaten Inhalte)'),
  ('moderator',           true,  false, 'Moderation der Community'),
  ('school_admin',        true,  true,  'Schuladministration (auf eine Schule beschränkt)'),
  ('license_manager',     true,  false, 'Lizenzverwaltung');

insert into public.permissions (key, description) values
  ('users.read',          'Stammdaten von Konten einsehen (keine privaten Inhalte)'),
  ('users.manage_roles',  'Rollen vergeben und entziehen'),
  ('users.invite',        'Einladungscodes für Rollen erstellen'),
  ('schools.manage',      'Schulen anlegen und bearbeiten'),
  ('classes.manage_all',  'Alle Klassen einer Schule verwalten'),
  ('content.manage',      'Inhalte bearbeiten'),
  ('content.publish',     'Inhalte veröffentlichen'),
  ('licenses.manage',     'Lizenzen verwalten'),
  ('moderation.manage',   'Community-Meldungen bearbeiten'),
  ('audit.read',          'Audit-Protokoll einsehen'),
  ('settings.manage',     'App-Einstellungen ändern');

insert into public.role_permissions (role_key, permission_key)
select 'super_admin', key from public.permissions;

insert into public.role_permissions (role_key, permission_key) values
  ('content_manager', 'content.manage'),
  ('content_manager', 'content.publish'),
  ('support',         'users.read'),
  ('moderator',       'moderation.manage'),
  ('school_admin',    'users.read'),
  ('school_admin',    'users.invite'),
  ('school_admin',    'schools.manage'),
  ('school_admin',    'classes.manage_all'),
  ('license_manager', 'licenses.manage'),
  ('license_manager', 'users.read');

-- -----------------------------------------------------------------------------
-- Profile
-- -----------------------------------------------------------------------------
create table public.profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  account_kind text not null default 'adult' check (account_kind in ('adult', 'student')),
  display_name text check (char_length(display_name) between 1 and 60),
  -- Schüler:innen: frei gewählter Alias (kein Klarname nötig) und Benutzername.
  username extensions.citext unique check (username ~ '^[a-z0-9][a-z0-9_.-]{2,23}$'),
  locale text not null default 'de' check (locale in ('de', 'en')),
  is_demo boolean not null default false,
  onboarding_completed_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint student_has_username check (account_kind <> 'student' or username is not null)
);
create trigger profiles_updated_at before update on public.profiles
  for each row execute function private.set_updated_at();

-- -----------------------------------------------------------------------------
-- Rollenzuweisungen
-- -----------------------------------------------------------------------------
create table public.user_roles (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles (id) on delete cascade,
  role_key text not null references public.roles (key),
  -- Schul-Bezug nur für school_scoped-Rollen; FK folgt in Migration 2.
  school_id uuid,
  granted_by uuid references public.profiles (id) on delete set null,
  granted_at timestamptz not null default now(),
  expires_at timestamptz,
  revoked_at timestamptz
);
create unique index user_roles_active_unique
  on public.user_roles (user_id, role_key, coalesce(school_id, '00000000-0000-0000-0000-000000000000'::uuid))
  where revoked_at is null;
create index user_roles_user_idx on public.user_roles (user_id) where revoked_at is null;

create function private.check_role_scope() returns trigger
language plpgsql set search_path = '' as $$
declare v_scoped boolean;
begin
  select r.school_scoped into v_scoped from public.roles r where r.key = new.role_key;
  if v_scoped and new.school_id is null then
    raise exception 'role % requires a school', new.role_key using errcode = '23514';
  end if;
  if not v_scoped and new.school_id is not null then
    raise exception 'role % must not be school scoped', new.role_key using errcode = '23514';
  end if;
  return new;
end;
$$;
create trigger user_roles_scope before insert or update on public.user_roles
  for each row execute function private.check_role_scope();

-- -----------------------------------------------------------------------------
-- RLS-Hilfsfunktionen (SECURITY DEFINER, damit Policies nicht rekursiv werden)
-- -----------------------------------------------------------------------------
create function private.active_roles(p_user uuid default auth.uid())
returns table (role_key text, school_id uuid)
language sql stable security definer set search_path = '' as $$
  select ur.role_key, ur.school_id
  from public.user_roles ur
  where ur.user_id = p_user
    and ur.revoked_at is null
    and (ur.expires_at is null or ur.expires_at > now())
$$;

create function private.has_role(p_role text, p_user uuid default auth.uid())
returns boolean language sql stable security definer set search_path = '' as $$
  select exists (select 1 from private.active_roles(p_user) r where r.role_key = p_role)
$$;

create function private.is_admin(p_user uuid default auth.uid())
returns boolean language sql stable security definer set search_path = '' as $$
  select exists (
    select 1 from private.active_roles(p_user) r
    join public.roles ro on ro.key = r.role_key
    where ro.is_admin
  )
$$;

-- Globale Berechtigung, oder schulbezogene Berechtigung für p_school.
create function private.has_permission(p_permission text, p_school uuid default null, p_user uuid default auth.uid())
returns boolean language sql stable security definer set search_path = '' as $$
  select exists (
    select 1
    from private.active_roles(p_user) r
    join public.role_permissions rp on rp.role_key = r.role_key
    where rp.permission_key = p_permission
      and (r.school_id is null or (p_school is not null and r.school_id = p_school))
  )
$$;

create function private.is_demo_user(p_user uuid default auth.uid())
returns boolean language sql stable security definer set search_path = '' as $$
  select coalesce((select p.is_demo from public.profiles p where p.id = p_user), false)
$$;

-- -----------------------------------------------------------------------------
-- Audit-Log (nur über private.audit() beschreibbar)
-- -----------------------------------------------------------------------------
create table public.audit_logs (
  id bigint generated always as identity primary key,
  actor_id uuid references public.profiles (id) on delete set null,
  action text not null check (action ~ '^[a-z_]+\.[a-z_]+$'),
  target_table text,
  target_id uuid,
  school_id uuid,
  metadata jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now()
);
create index audit_logs_created_idx on public.audit_logs (created_at desc);
create index audit_logs_school_idx on public.audit_logs (school_id, created_at desc);

create function private.audit(
  p_action text, p_target_table text default null, p_target_id uuid default null,
  p_school uuid default null, p_metadata jsonb default '{}'::jsonb
) returns void language sql security definer set search_path = '' as $$
  insert into public.audit_logs (actor_id, action, target_table, target_id, school_id, metadata)
  values (auth.uid(), p_action, p_target_table, p_target_id, p_school, coalesce(p_metadata, '{}'::jsonb))
$$;

-- -----------------------------------------------------------------------------
-- Einstellungen, Ziele, Einwilligungen
-- -----------------------------------------------------------------------------
create table public.user_preferences (
  user_id uuid primary key references public.profiles (id) on delete cascade,
  theme text not null default 'system' check (theme in ('system', 'light', 'dark')),
  text_size text not null default 'normal' check (text_size in ('normal', 'large')),
  hand_font boolean not null default true,
  reduce_motion boolean not null default false,
  notifications_enabled boolean not null default false,
  -- Teilen-Modus. Es gibt bewusst KEINE automatische Freigabe an Lehrkräfte
  -- oder Eltern (freigegebene Entscheidung): Inhalte sind privat und werden
  -- höchstens einzeln geteilt. 'ask_each_time' = bei jedem Eintrag fragen,
  -- 'always_private' = Teilen-Option ausblenden.
  sharing_mode text not null default 'ask_each_time' check (sharing_mode in ('ask_each_time', 'always_private')),
  sharing_explained_at timestamptz,
  updated_at timestamptz not null default now()
);
create trigger user_preferences_updated_at before update on public.user_preferences
  for each row execute function private.set_updated_at();

create table public.user_goals (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles (id) on delete cascade,
  goal_key text not null check (goal_key ~ '^[a-z_]{2,40}$'),
  created_at timestamptz not null default now(),
  unique (user_id, goal_key)
);

-- Ziele aus der Onboarding-Vorlage (max. 4 von 6).
create function private.check_goal_limit() returns trigger
language plpgsql set search_path = '' as $$
begin
  if new.goal_key not in ('inner_calm', 'energy', 'connection', 'confidence', 'self_trust', 'learning') then
    raise exception 'unknown goal' using errcode = '23514';
  end if;
  if (select count(*) from public.user_goals g where g.user_id = new.user_id) >= 4 then
    raise exception 'at most 4 goals' using errcode = '23514';
  end if;
  return new;
end;
$$;
create trigger user_goals_limit before insert on public.user_goals
  for each row execute function private.check_goal_limit();

create table public.consents (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles (id) on delete cascade,
  consent_key text not null check (consent_key ~ '^[a-z_]{2,40}$'),
  -- Version des jeweiligen Rechtstexts (Texte selbst sind [PLATZHALTER]).
  version text not null check (char_length(version) between 1 and 20),
  granted_at timestamptz not null default now(),
  withdrawn_at timestamptz
);
create index consents_user_idx on public.consents (user_id, consent_key);

create table public.app_settings (
  key text primary key check (key ~ '^[a-z_.]{2,60}$'),
  value jsonb not null,
  is_public boolean not null default false,
  updated_by uuid references public.profiles (id) on delete set null,
  updated_at timestamptz not null default now()
);
create trigger app_settings_updated_at before update on public.app_settings
  for each row execute function private.set_updated_at();

-- -----------------------------------------------------------------------------
-- Rate-Limits (feste Zeitfenster). Wird von serverseitigen Funktionen genutzt.
-- -----------------------------------------------------------------------------
create table private.rate_limits (
  bucket text not null,
  subject text not null,
  window_start timestamptz not null,
  hits integer not null default 0,
  primary key (bucket, subject, window_start)
);

-- true = erlaubt (und Zähler erhöht), false = Limit erreicht.
create function private.hit_rate_limit(p_bucket text, p_subject text, p_max integer, p_window_seconds integer)
returns boolean language plpgsql security definer set search_path = '' as $$
declare
  v_window timestamptz := to_timestamp(floor(extract(epoch from now()) / p_window_seconds) * p_window_seconds);
  v_hits integer;
begin
  if p_subject is null or p_subject = '' then
    raise exception 'rate limit subject required' using errcode = '22023';
  end if;
  insert into private.rate_limits as rl (bucket, subject, window_start, hits)
  values (p_bucket, p_subject, v_window, 1)
  on conflict (bucket, subject, window_start) do update set hits = rl.hits + 1
  returning hits into v_hits;
  -- alte Fenster gelegentlich aufräumen
  if random() < 0.01 then
    delete from private.rate_limits where window_start < now() - interval '1 day';
  end if;
  return v_hits <= p_max;
end;
$$;

-- -----------------------------------------------------------------------------
-- Neue Konten: Profil, Einstellungen und (eingeschränkt) Rolle anlegen
-- -----------------------------------------------------------------------------
-- * raw_app_meta_data kann nur serverseitig (Service-Rolle) gesetzt werden:
--   account_kind = 'student', username, is_demo.
-- * raw_user_meta_data wählt die Person bei der Registrierung selbst; daraus
--   wird ausschließlich 'parent' oder 'private_participant' übernommen.
--   Lehrkraft- und Admin-Rollen gibt es nur über Einladungs-/Aktivierungscodes.
create function private.handle_new_user() returns trigger
language plpgsql security definer set search_path = '' as $$
declare
  v_kind text := case when new.raw_app_meta_data ->> 'account_kind' = 'student' then 'student' else 'adult' end;
  v_demo boolean := coalesce((new.raw_app_meta_data ->> 'is_demo')::boolean, false);
  v_locale text := case when new.raw_user_meta_data ->> 'locale' = 'en' then 'en' else 'de' end;
  v_signup_role text := new.raw_user_meta_data ->> 'signup_role';
  v_name text := nullif(btrim(coalesce(new.raw_user_meta_data ->> 'display_name', '')), '');
begin
  insert into public.profiles (id, account_kind, display_name, username, locale, is_demo)
  values (
    new.id, v_kind, left(v_name, 60),
    case when v_kind = 'student' then new.raw_app_meta_data ->> 'username' end,
    v_locale, v_demo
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
create trigger on_auth_user_created after insert on auth.users
  for each row execute function private.handle_new_user();

-- -----------------------------------------------------------------------------
-- Rollenverwaltung durch Administration
-- -----------------------------------------------------------------------------
create function public.admin_grant_role(p_user uuid, p_role text, p_school uuid default null)
returns uuid language plpgsql security definer set search_path = '' as $$
declare v_id uuid;
begin
  if auth.uid() is null or not private.has_permission('users.manage_roles') then
    raise exception 'not allowed' using errcode = '42501';
  end if;
  if p_user = auth.uid() then
    raise exception 'own roles cannot be changed' using errcode = '42501';
  end if;
  if p_role = 'student' or exists (select 1 from public.profiles where id = p_user and account_kind = 'student') then
    raise exception 'student accounts cannot receive additional roles' using errcode = '42501';
  end if;
  if private.is_demo_user(p_user) and exists (select 1 from public.roles where key = p_role and is_admin) then
    raise exception 'demo accounts cannot receive admin roles' using errcode = '42501';
  end if;
  insert into public.user_roles (user_id, role_key, school_id, granted_by)
  values (p_user, p_role, p_school, auth.uid())
  returning id into v_id;
  perform private.audit('roles.grant', 'user_roles', v_id, p_school, jsonb_build_object('user_id', p_user, 'role', p_role));
  return v_id;
end;
$$;

create function public.admin_revoke_role(p_user_role_id uuid)
returns void language plpgsql security definer set search_path = '' as $$
declare v_row public.user_roles;
begin
  if auth.uid() is null or not private.has_permission('users.manage_roles') then
    raise exception 'not allowed' using errcode = '42501';
  end if;
  select * into v_row from public.user_roles where id = p_user_role_id and revoked_at is null;
  if not found then
    raise exception 'role assignment not found' using errcode = 'P0002';
  end if;
  if v_row.user_id = auth.uid() then
    raise exception 'own roles cannot be changed' using errcode = '42501';
  end if;
  update public.user_roles set revoked_at = now() where id = p_user_role_id;
  perform private.audit('roles.revoke', 'user_roles', p_user_role_id, v_row.school_id,
    jsonb_build_object('user_id', v_row.user_id, 'role', v_row.role_key));
end;
$$;

-- Eigene aktive Rollen (für die Navigation der App).
create function public.my_roles()
returns table (role_key text, school_id uuid)
language sql stable security definer set search_path = '' as $$
  select r.role_key, r.school_id from private.active_roles(auth.uid()) r
$$;

create function public.my_permissions(p_school uuid default null)
returns setof text language sql stable security definer set search_path = '' as $$
  select distinct rp.permission_key
  from private.active_roles(auth.uid()) r
  join public.role_permissions rp on rp.role_key = r.role_key
  where r.school_id is null or r.school_id = p_school
$$;

-- -----------------------------------------------------------------------------
-- RLS
-- -----------------------------------------------------------------------------
alter table public.roles enable row level security;
alter table public.permissions enable row level security;
alter table public.role_permissions enable row level security;
alter table public.profiles enable row level security;
alter table public.user_roles enable row level security;
alter table public.audit_logs enable row level security;
alter table public.user_preferences enable row level security;
alter table public.user_goals enable row level security;
alter table public.consents enable row level security;
alter table public.app_settings enable row level security;

-- anon braucht keine dieser Tabellen.
revoke all on public.roles, public.permissions, public.role_permissions, public.profiles,
  public.user_roles, public.audit_logs, public.user_preferences, public.user_goals,
  public.consents, public.app_settings from anon;

-- Konfiguration: lesbar für angemeldete Konten, schreibbar nur per Migration.
revoke insert, update, delete, truncate on public.roles, public.permissions, public.role_permissions from authenticated;
create policy "roles readable" on public.roles for select to authenticated using (true);
create policy "permissions readable" on public.permissions for select to authenticated using (true);
create policy "role_permissions readable" on public.role_permissions for select to authenticated using (true);

-- Profile: eigene Daten; weitere Sichtbarkeit (Lehrkraft, Eltern, Schule)
-- folgt in Migration 2. Nur ausgewählte Spalten sind selbst änderbar.
revoke insert, delete, truncate, update on public.profiles from authenticated;
grant update (display_name, locale, onboarding_completed_at) on public.profiles to authenticated;
create policy "profiles own read" on public.profiles for select to authenticated
  using (id = (select auth.uid()));
create policy "profiles own update" on public.profiles for update to authenticated
  using (id = (select auth.uid())) with check (id = (select auth.uid()));
create policy "profiles admin read" on public.profiles for select to authenticated
  using ((select private.has_permission('users.read')));

-- Rollen: nie selbst schreibbar.
revoke insert, update, delete, truncate on public.user_roles from authenticated;
create policy "user_roles own read" on public.user_roles for select to authenticated
  using (user_id = (select auth.uid()));
create policy "user_roles admin read" on public.user_roles for select to authenticated
  using ((select private.has_permission('users.read')));

-- Audit-Log: nur lesbar mit audit.read (global oder für die eigene Schule).
revoke insert, update, delete, truncate on public.audit_logs from authenticated;
create policy "audit read" on public.audit_logs for select to authenticated
  using (private.has_permission('audit.read', school_id));

-- Einstellungen: nur Eigentümer:in.
revoke insert, delete, truncate on public.user_preferences from authenticated;
create policy "preferences own read" on public.user_preferences for select to authenticated
  using (user_id = (select auth.uid()));
create policy "preferences own update" on public.user_preferences for update to authenticated
  using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));

-- Ziele: nur Eigentümer:in.
revoke update, truncate on public.user_goals from authenticated;
create policy "goals own read" on public.user_goals for select to authenticated
  using (user_id = (select auth.uid()));
create policy "goals own insert" on public.user_goals for insert to authenticated
  with check (user_id = (select auth.uid()));
create policy "goals own delete" on public.user_goals for delete to authenticated
  using (user_id = (select auth.uid()));

-- Einwilligungen: erteilen und widerrufen (nur withdrawn_at änderbar), nie löschen.
revoke update, delete, truncate on public.consents from authenticated;
grant update (withdrawn_at) on public.consents to authenticated;
create policy "consents own read" on public.consents for select to authenticated
  using (user_id = (select auth.uid()));
create policy "consents own insert" on public.consents for insert to authenticated
  with check (user_id = (select auth.uid()) and withdrawn_at is null);
create policy "consents own withdraw" on public.consents for update to authenticated
  using (user_id = (select auth.uid()) and withdrawn_at is null)
  with check (user_id = (select auth.uid()) and withdrawn_at is not null);

-- App-Einstellungen
create policy "settings public read" on public.app_settings for select to authenticated
  using (is_public or (select private.has_permission('settings.manage')));
create policy "settings manage insert" on public.app_settings for insert to authenticated
  with check ((select private.has_permission('settings.manage')));
create policy "settings manage update" on public.app_settings for update to authenticated
  using ((select private.has_permission('settings.manage')))
  with check ((select private.has_permission('settings.manage')));
create policy "settings manage delete" on public.app_settings for delete to authenticated
  using ((select private.has_permission('settings.manage')));

-- -----------------------------------------------------------------------------
-- Funktionsrechte
-- -----------------------------------------------------------------------------
revoke all on all functions in schema private from public, anon, authenticated;
grant execute on function
  private.active_roles(uuid), private.has_role(text, uuid), private.is_admin(uuid),
  private.has_permission(text, uuid, uuid), private.is_demo_user(uuid)
  to authenticated, service_role;
grant execute on function private.hit_rate_limit(text, text, integer, integer), private.audit(text, text, uuid, uuid, jsonb)
  to service_role;
revoke all on table private.rate_limits from public, anon, authenticated;

revoke all on function public.admin_grant_role(uuid, text, uuid), public.admin_revoke_role(uuid),
  public.my_roles(), public.my_permissions(uuid) from public, anon;
grant execute on function public.admin_grant_role(uuid, text, uuid), public.admin_revoke_role(uuid),
  public.my_roles(), public.my_permissions(uuid) to authenticated, service_role;

-- Rate-Limit-Zugang für den Next.js-Server (Service-Rolle), z. B. Schüler-Login.
create function public.rate_limit_hit(p_bucket text, p_subject text, p_max integer, p_window_seconds integer)
returns boolean language sql security definer set search_path = '' as $$
  select private.hit_rate_limit(p_bucket, p_subject, p_max, p_window_seconds)
$$;
revoke all on function public.rate_limit_hit(text, text, integer, integer) from public, anon, authenticated;
grant execute on function public.rate_limit_hit(text, text, integer, integer) to service_role;
