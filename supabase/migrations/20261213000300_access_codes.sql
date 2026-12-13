-- =============================================================================
-- RESO – Migration 3: Zugangscodes
-- Klassencodes, Schüler-Einmalcodes, Eltern-Verknüpfungscodes, Einladungen.
--
-- Grundsätze
-- * Codes werden zufällig erzeugt (CSPRNG), nur einmal im Klartext an die
--   erstellende Person zurückgegeben und ausschließlich als HMAC-SHA-256 mit
--   serverseitigem Pepper gespeichert. Ein Wiederabruf ist nicht möglich.
-- * Jeder Code läuft ab, kann widerrufen werden und hat eine Nutzungsgrenze.
-- * Einlösen ist rate-limitiert. Einlöse-Funktionen werfen bei ungültigen
--   Codes keinen Fehler (sonst würde der Rate-Limit-Zähler zurückgerollt),
--   sondern geben {ok:false, reason} zurück – ohne zu verraten, ob ein Code
--   existiert, abgelaufen oder verbraucht ist.
-- * Ein Klassencode erlaubt nur eine Beitrittsanfrage. Er liefert Klassen- und
--   Schulnamen, aber keinerlei Daten über Schüler:innen.
-- =============================================================================

create table private.app_secrets (
  name text primary key,
  value text not null,
  created_at timestamptz not null default now()
);
revoke all on private.app_secrets from public, anon, authenticated;
insert into private.app_secrets (name, value)
values ('code_pepper', encode(extensions.gen_random_bytes(32), 'hex'))
on conflict (name) do nothing;

-- 32 Zeichen ohne Verwechslungsgefahr (kein 0/O, 1/I): A–Z ohne I und O, 2–9.
-- 256 ist durch 32 teilbar → jedes Zeichen gleich wahrscheinlich (5 Bit je Zeichen).
create function private.generate_code(p_length integer)
returns text language plpgsql volatile set search_path = '' as $$
declare
  v_alphabet constant text := 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  v_bytes bytea := extensions.gen_random_bytes(p_length);
  v_out text := '';
begin
  for i in 0 .. p_length - 1 loop
    v_out := v_out || substr(v_alphabet, (get_byte(v_bytes, i) % 32) + 1, 1);
  end loop;
  return v_out;
end;
$$;

create function private.normalize_code(p_code text)
returns text language sql immutable set search_path = '' as $$
  select regexp_replace(upper(coalesce(p_code, '')), '[^A-Z0-9]', '', 'g')
$$;

create function private.hash_code(p_kind text, p_code text)
returns text language sql stable security definer set search_path = '' as $$
  select encode(
    extensions.hmac(
      p_kind || ':' || private.normalize_code(p_code),
      (select s.value from private.app_secrets s where s.name = 'code_pepper'),
      'sha256'),
    'hex')
$$;

create table private.access_codes (
  id uuid primary key default gen_random_uuid(),
  kind text not null check (kind in ('class_join', 'student_access', 'parent_link', 'invitation')),
  code_hash text not null unique,
  class_id uuid references public.classes (id) on delete cascade,
  student_id uuid references public.profiles (id) on delete cascade,
  school_id uuid references public.schools (id) on delete cascade,
  role_key text references public.roles (key),
  email extensions.citext,
  max_uses integer not null default 1 check (max_uses between 1 and 500),
  use_count integer not null default 0 check (use_count >= 0),
  expires_at timestamptz not null,
  revoked_at timestamptz,
  last_used_at timestamptz,
  created_by uuid references public.profiles (id) on delete set null,
  created_at timestamptz not null default now(),
  constraint access_code_shape check (
    (kind = 'class_join'     and class_id is not null and student_id is null and role_key is null)
 or (kind = 'student_access' and student_id is not null and max_uses = 1 and role_key is null)
 or (kind = 'parent_link'    and student_id is not null and max_uses = 1 and role_key is null)
 or (kind = 'invitation'     and role_key is not null and class_id is null and student_id is null)
  ),
  constraint access_code_lifetime check (expires_at <= created_at + interval '31 days')
);
create index access_codes_class_idx on private.access_codes (class_id) where kind = 'class_join';
create index access_codes_student_idx on private.access_codes (student_id);
revoke all on private.access_codes from public, anon, authenticated;

create table private.code_redemptions (
  id bigint generated always as identity primary key,
  code_id uuid not null references private.access_codes (id) on delete cascade,
  user_id uuid references public.profiles (id) on delete set null,
  redeemed_at timestamptz not null default now()
);
revoke all on private.code_redemptions from public, anon, authenticated;

-- Gültigen Code finden und sperren (null, wenn ungültig/abgelaufen/verbraucht).
create function private.find_valid_code(p_kind text, p_code text)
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

create function private.issue_code(
  p_kind text, p_length integer, p_valid interval, p_max_uses integer,
  p_class uuid default null, p_student uuid default null, p_school uuid default null,
  p_role text default null, p_email text default null
) returns table (code_id uuid, code text, expires_at timestamptz)
language plpgsql security definer set search_path = '' as $$
declare v_code text; v_id uuid; v_exp timestamptz := now() + p_valid;
begin
  loop
    v_code := private.generate_code(p_length);
    begin
      insert into private.access_codes (kind, code_hash, class_id, student_id, school_id, role_key, email,
                                        max_uses, expires_at, created_by)
      values (p_kind, private.hash_code(p_kind, v_code), p_class, p_student, p_school, p_role, p_email,
              p_max_uses, v_exp, auth.uid())
      returning id into v_id;
      exit;
    exception when unique_violation then
      -- extrem unwahrscheinlich; neuer Versuch
    end;
  end loop;
  return query select v_id, v_code, v_exp;
end;
$$;

create function private.mark_code_used(p_code_id uuid, p_user uuid)
returns void language sql security definer set search_path = '' as $$
  update private.access_codes set use_count = use_count + 1, last_used_at = now() where id = p_code_id;
  insert into private.code_redemptions (code_id, user_id) values (p_code_id, p_user);
$$;

create function private.fail(p_reason text) returns jsonb language sql immutable as $$
  select jsonb_build_object('ok', false, 'reason', p_reason)
$$;

-- =============================================================================
-- Klassencodes
-- =============================================================================
create function public.create_class_join_code(p_class uuid, p_valid_hours integer default 168, p_max_uses integer default 40)
returns table (code_id uuid, code text, expires_at timestamptz)
language plpgsql security definer set search_path = '' as $$
declare v_school uuid := private.class_school(p_class);
begin
  if auth.uid() is null or v_school is null
     or not (private.is_class_teacher(p_class) or private.has_permission('classes.manage_all', v_school)) then
    raise exception 'not allowed' using errcode = '42501';
  end if;
  if p_valid_hours not between 1 and 24 * 30 or p_max_uses not between 1 and 100 then
    raise exception 'invalid code settings' using errcode = '22023';
  end if;
  if exists (select 1 from public.classes where id = p_class and archived_at is not null) then
    raise exception 'class is archived' using errcode = '55000';
  end if;
  -- Pro Klasse ist nur ein Code aktiv.
  update private.access_codes set revoked_at = now()
   where kind = 'class_join' and class_id = p_class and revoked_at is null;
  perform private.audit('codes.class_join_create', 'classes', p_class, v_school,
    jsonb_build_object('valid_hours', p_valid_hours, 'max_uses', p_max_uses));
  return query select * from private.issue_code('class_join', 8, make_interval(hours => p_valid_hours), p_max_uses, p_class);
end;
$$;

create function public.list_class_join_codes(p_class uuid)
returns table (code_id uuid, expires_at timestamptz, max_uses integer, use_count integer,
               revoked_at timestamptz, created_at timestamptz)
language plpgsql stable security definer set search_path = '' as $$
begin
  if auth.uid() is null or not (private.is_class_teacher(p_class)
     or private.has_permission('classes.manage_all', private.class_school(p_class))) then
    raise exception 'not allowed' using errcode = '42501';
  end if;
  return query
    select c.id, c.expires_at, c.max_uses, c.use_count, c.revoked_at, c.created_at
      from private.access_codes c
     where c.kind = 'class_join' and c.class_id = p_class
     order by c.created_at desc
     limit 20;
end;
$$;

-- Nur für den Next.js-Server (Service-Rolle). p_client_key = Hash der Client-IP.
create function public.check_class_code(p_code text, p_client_key text)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare v_code private.access_codes; v_class public.classes; v_school public.schools;
begin
  if not private.hit_rate_limit('class_code', p_client_key, 10, 600) then
    return private.fail('rate_limited');
  end if;
  v_code := private.find_valid_code('class_join', p_code);
  if v_code.id is null then
    return private.fail('invalid');
  end if;
  select * into v_class from public.classes where id = v_code.class_id;
  select * into v_school from public.schools where id = v_class.school_id;
  if v_class.archived_at is not null or v_school.archived_at is not null then
    return private.fail('invalid');
  end if;
  return jsonb_build_object('ok', true, 'code_id', v_code.id, 'class_id', v_class.id,
    'class_name', v_class.name, 'school_name', v_school.name, 'is_demo', v_school.is_demo);
end;
$$;

-- Nur für den Next.js-Server: nach Anlegen des Schülerkontos Beitritt anfragen.
create function public.register_student_join(p_code_id uuid, p_student uuid)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare v_code private.access_codes; v_membership uuid;
begin
  select * into v_code from private.access_codes
   where id = p_code_id and kind = 'class_join' and revoked_at is null
     and expires_at > now() and use_count < max_uses
   for update;
  if not found then
    return private.fail('invalid');
  end if;
  insert into public.class_memberships (class_id, student_id)
  values (v_code.class_id, p_student)
  on conflict (class_id, student_id) do nothing
  returning id into v_membership;
  if v_membership is null then
    return private.fail('already_requested');
  end if;
  perform private.mark_code_used(v_code.id, p_student);
  return jsonb_build_object('ok', true, 'membership_id', v_membership, 'class_id', v_code.class_id);
end;
$$;

-- =============================================================================
-- Schüler-Einmalcodes (z. B. neues Gerät, PIN vergessen)
-- =============================================================================
create function public.create_student_access_code(p_student uuid, p_valid_hours integer default 72)
returns table (code_id uuid, code text, expires_at timestamptz)
language plpgsql security definer set search_path = '' as $$
begin
  if auth.uid() is null or not exists (
    select 1 from public.class_memberships cm
     where cm.student_id = p_student and cm.status = 'active' and private.is_class_teacher(cm.class_id)
  ) then
    raise exception 'not allowed' using errcode = '42501';
  end if;
  if p_valid_hours not between 1 and 24 * 7 then
    raise exception 'invalid code settings' using errcode = '22023';
  end if;
  update private.access_codes set revoked_at = now()
   where kind = 'student_access' and student_id = p_student and revoked_at is null and use_count = 0;
  perform private.audit('codes.student_access_create', 'profiles', p_student, null, '{}'::jsonb);
  return query select * from private.issue_code('student_access', 10, make_interval(hours => p_valid_hours), 1,
    null, p_student);
end;
$$;

-- Nur für den Next.js-Server.
create function public.consume_student_access_code(p_code text, p_client_key text)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare v_code private.access_codes; v_username text;
begin
  if not private.hit_rate_limit('student_code', p_client_key, 10, 900) then
    return private.fail('rate_limited');
  end if;
  v_code := private.find_valid_code('student_access', p_code);
  if v_code.id is null then
    return private.fail('invalid');
  end if;
  select username into v_username from public.profiles where id = v_code.student_id;
  perform private.mark_code_used(v_code.id, v_code.student_id);
  return jsonb_build_object('ok', true, 'student_id', v_code.student_id, 'username', v_username);
end;
$$;

-- =============================================================================
-- Eltern-Verknüpfung
-- =============================================================================
create function public.create_parent_link_code(p_student uuid, p_valid_days integer default 14)
returns table (code_id uuid, code text, expires_at timestamptz)
language plpgsql security definer set search_path = '' as $$
begin
  if auth.uid() is null or not exists (
    select 1 from public.class_memberships cm
     where cm.student_id = p_student and cm.status = 'active' and private.is_class_teacher(cm.class_id)
  ) then
    raise exception 'not allowed' using errcode = '42501';
  end if;
  if p_valid_days not between 1 and 30 then
    raise exception 'invalid code settings' using errcode = '22023';
  end if;
  perform private.audit('codes.parent_link_create', 'profiles', p_student, null, '{}'::jsonb);
  return query select * from private.issue_code('parent_link', 10, make_interval(days => p_valid_days), 1,
    null, p_student);
end;
$$;

create function public.redeem_parent_link_code(p_code text)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare v_code private.access_codes; v_link uuid;
begin
  if auth.uid() is null then
    return private.fail('not_authenticated');
  end if;
  if not private.hit_rate_limit('parent_code', auth.uid()::text, 5, 3600) then
    return private.fail('rate_limited');
  end if;
  if not private.has_role('parent') then
    return private.fail('not_allowed');
  end if;
  v_code := private.find_valid_code('parent_link', p_code);
  if v_code.id is null then
    return private.fail('invalid');
  end if;
  if private.is_demo_user() is distinct from private.is_demo_user(v_code.student_id) then
    return private.fail('invalid');
  end if;
  if exists (select 1 from public.parent_student_links
              where parent_id = auth.uid() and student_id = v_code.student_id and status = 'active') then
    return private.fail('already_linked');
  end if;
  insert into public.parent_student_links (parent_id, student_id)
  values (auth.uid(), v_code.student_id)
  returning id into v_link;
  perform private.mark_code_used(v_code.id, auth.uid());
  perform private.audit('parents.link', 'parent_student_links', v_link, null,
    jsonb_build_object('student_id', v_code.student_id));
  return jsonb_build_object('ok', true, 'link_id', v_link);
end;
$$;

-- =============================================================================
-- Einladungen (Rollenvergabe, z. B. Lehrkraft einer Schule)
-- =============================================================================
create function public.create_invitation(
  p_role text, p_school uuid default null, p_valid_days integer default 14,
  p_max_uses integer default 1, p_email text default null
) returns table (code_id uuid, code text, expires_at timestamptz)
language plpgsql security definer set search_path = '' as $$
declare v_role public.roles;
begin
  select * into v_role from public.roles where key = p_role;
  if auth.uid() is null or not found or p_role = 'student' then
    raise exception 'not allowed' using errcode = '42501';
  end if;
  -- Lehrkräfte einer Schule: Schuladministration dieser Schule oder global.
  -- Alle anderen Rollen: nur mit globaler Rollenverwaltung.
  if not (
    (p_role = 'teacher' and p_school is not null and private.has_permission('users.invite', p_school))
    or private.has_permission('users.manage_roles')
  ) then
    raise exception 'not allowed' using errcode = '42501';
  end if;
  if v_role.school_scoped and p_school is null then
    raise exception 'role requires a school' using errcode = '22023';
  end if;
  if p_valid_days not between 1 and 30 or p_max_uses not between 1 and 50
     or (v_role.is_admin and p_max_uses <> 1) then
    raise exception 'invalid code settings' using errcode = '22023';
  end if;
  perform private.audit('codes.invitation_create', 'roles', null, p_school,
    jsonb_build_object('role', p_role, 'max_uses', p_max_uses, 'email_bound', p_email is not null));
  return query select * from private.issue_code('invitation', 12, make_interval(days => p_valid_days), p_max_uses,
    null, null, p_school, p_role, nullif(lower(btrim(p_email)), ''));
end;
$$;

create function public.redeem_invitation(p_code text)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare v_code private.access_codes; v_role public.roles; v_profile public.profiles;
begin
  if auth.uid() is null then
    return private.fail('not_authenticated');
  end if;
  if not private.hit_rate_limit('invitation', auth.uid()::text, 5, 3600) then
    return private.fail('rate_limited');
  end if;
  select * into v_profile from public.profiles where id = auth.uid();
  if v_profile.account_kind = 'student' then
    return private.fail('not_allowed');
  end if;
  v_code := private.find_valid_code('invitation', p_code);
  if v_code.id is null then
    return private.fail('invalid');
  end if;
  if v_code.email is not null and v_code.email <> (auth.jwt() ->> 'email')::extensions.citext then
    return private.fail('invalid');
  end if;
  if v_code.school_id is not null and v_profile.is_demo is distinct from private.school_is_demo(v_code.school_id) then
    return private.fail('invalid');
  end if;
  select * into v_role from public.roles where key = v_code.role_key;
  if v_profile.is_demo and v_role.is_admin then
    return private.fail('invalid');
  end if;

  insert into public.user_roles (user_id, role_key, school_id, granted_by)
  values (auth.uid(), v_code.role_key, case when v_role.school_scoped then v_code.school_id end, v_code.created_by)
  on conflict do nothing;

  if v_code.role_key = 'teacher' and v_code.school_id is not null then
    insert into public.school_memberships (school_id, user_id, member_role)
    values (v_code.school_id, auth.uid(), 'teacher')
    on conflict (school_id, user_id, member_role) do update set status = 'active';
  end if;

  perform private.mark_code_used(v_code.id, auth.uid());
  perform private.audit('roles.invitation_redeemed', 'user_roles', null, v_code.school_id,
    jsonb_build_object('role', v_code.role_key));
  return jsonb_build_object('ok', true, 'role', v_code.role_key, 'school_id', v_code.school_id);
end;
$$;

-- Widerruf eines Codes durch Ersteller:in, Klassenlehrkraft oder Administration.
create function public.revoke_access_code(p_code_id uuid)
returns void language plpgsql security definer set search_path = '' as $$
declare v_code private.access_codes;
begin
  select * into v_code from private.access_codes where id = p_code_id for update;
  if not found or auth.uid() is null or not (
    v_code.created_by = auth.uid()
    or (v_code.class_id is not null and private.is_class_teacher(v_code.class_id))
    or private.has_permission('users.manage_roles')
    or (v_code.school_id is not null and private.has_permission('users.invite', v_code.school_id))
  ) then
    raise exception 'not allowed' using errcode = '42501';
  end if;
  update private.access_codes set revoked_at = coalesce(revoked_at, now()) where id = p_code_id;
  perform private.audit('codes.revoke', null, p_code_id, v_code.school_id, jsonb_build_object('kind', v_code.kind));
end;
$$;

-- =============================================================================
-- Funktionsrechte
-- =============================================================================
revoke all on function private.generate_code(integer), private.normalize_code(text), private.hash_code(text, text),
  private.find_valid_code(text, text),
  private.issue_code(text, integer, interval, integer, uuid, uuid, uuid, text, text),
  private.mark_code_used(uuid, uuid), private.fail(text)
  from public, anon, authenticated;

revoke all on function
  public.create_class_join_code(uuid, integer, integer), public.list_class_join_codes(uuid),
  public.check_class_code(text, text), public.register_student_join(uuid, uuid),
  public.create_student_access_code(uuid, integer), public.consume_student_access_code(text, text),
  public.create_parent_link_code(uuid, integer), public.redeem_parent_link_code(text),
  public.create_invitation(text, uuid, integer, integer, text), public.redeem_invitation(text),
  public.revoke_access_code(uuid)
  from public, anon, authenticated;

-- Angemeldete Konten (Berechtigung wird in der Funktion geprüft)
grant execute on function
  public.create_class_join_code(uuid, integer, integer), public.list_class_join_codes(uuid),
  public.create_student_access_code(uuid, integer), public.create_parent_link_code(uuid, integer),
  public.redeem_parent_link_code(text), public.create_invitation(text, uuid, integer, integer, text),
  public.redeem_invitation(text), public.revoke_access_code(uuid)
  to authenticated;

-- Ausschließlich serverseitig (Service-Rolle; Rate-Limit mit Client-Schlüssel)
grant execute on function
  public.check_class_code(text, text), public.register_student_join(uuid, uuid),
  public.consume_student_access_code(text, text)
  to service_role;
