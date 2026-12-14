-- Test-Hilfsfunktionen (nur Testdatenbank; nicht Teil der Migrationen).
-- Läuft als erste Datei und bleibt für alle weiteren Testdateien bestehen.
create schema if not exists tests;
grant usage on schema tests to anon, authenticated, service_role;

-- Legt ein Auth-Konto an; der Trigger erzeugt Profil, Einstellungen und Rolle.
create or replace function tests.create_user(
  p_email text,
  p_signup_role text default null,
  p_student_username text default null,
  p_is_demo boolean default false
) returns uuid language plpgsql security definer set search_path = '' as $$
declare v_id uuid;
begin
  -- id explizit: echtes Supabase hat für auth.users.id keinen Standardwert.
  insert into auth.users (id, email, raw_app_meta_data, raw_user_meta_data)
  values (
    gen_random_uuid(),
    p_email,
    jsonb_strip_nulls(jsonb_build_object(
      'account_kind', case when p_student_username is not null then 'student' end,
      'username', p_student_username,
      'is_demo', case when p_is_demo then true end)),
    jsonb_strip_nulls(jsonb_build_object('signup_role', p_signup_role, 'display_name', split_part(p_email, '@', 1)))
  )
  returning id into v_id;
  return v_id;
end;
$$;

create or replace function tests.user_id(p_email text) returns uuid
language sql stable security definer set search_path = '' as $$
  select id from auth.users where email = p_email
$$;

-- Direkte Rollenvergabe für Testaufbau (umgeht absichtlich die RPC-Prüfungen).
create or replace function tests.grant_role(p_user uuid, p_role text, p_school uuid default null)
returns void language sql security definer set search_path = '' as $$
  insert into public.user_roles (user_id, role_key, school_id) values (p_user, p_role, p_school)
$$;

create or replace function tests.authenticate_as(p_email text) returns void
language plpgsql as $$
declare v_id uuid := tests.user_id(p_email);
begin
  if v_id is null then raise exception 'unknown test user %', p_email; end if;
  perform set_config('role', 'authenticated', true);
  perform set_config('request.jwt.claims',
    json_build_object('sub', v_id, 'role', 'authenticated', 'email', p_email)::text, true);
end;
$$;

create or replace function tests.authenticate_as_service() returns void language plpgsql as $$
begin
  perform set_config('role', 'service_role', true);
  perform set_config('request.jwt.claims', '{"role":"service_role"}', true);
end;
$$;

create or replace function tests.authenticate_as_anon() returns void language plpgsql as $$
begin
  perform set_config('role', 'anon', true);
  perform set_config('request.jwt.claims', '{"role":"anon"}', true);
end;
$$;

create or replace function tests.clear_authentication() returns void language plpgsql as $$
begin
  perform set_config('role', 'postgres', true);
  perform set_config('request.jwt.claims', null, true);
end;
$$;

grant execute on all functions in schema tests to anon, authenticated, service_role;

select plan(1);
select ok(true, 'Test-Hilfsfunktionen angelegt');
select * from finish();
