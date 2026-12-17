-- =============================================================================
-- RESO – Migration 14: Demo-Zugang (Schaukonten, nur lesend)
-- Schaukonten werden von vielen Besucher:innen gemeinsam benutzt. Damit dort
-- niemand Texte oder personenbezogene Daten hinterlässt, die andere sehen,
-- lehnt die Datenbank JEDEN Schreibvorgang dieser Konten ab (Trigger auf allen
-- Tabellen, wirkt auch innerhalb von SECURITY-DEFINER-Funktionen).
-- * Nur Demo-Konten ohne Verwaltungsrolle können Schaukonto sein.
-- * Die Anmeldung läuft ausschließlich über den Server (DEMO_ACCESS_ENABLED).
-- * NEUE TABELLEN: am Ende der Migration `select private.protect_from_showcase();`
--   aufrufen – der pgTAP-Test 150 schlägt sonst fehl.
-- =============================================================================

create table private.demo_showcase (
  role_key text primary key check (role_key in ('student', 'teacher', 'parent', 'private_participant')),
  user_id uuid not null unique references public.profiles (id) on delete cascade
);
revoke all on private.demo_showcase from public, anon, authenticated;

create function private.check_showcase_account() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if not private.is_demo_user(new.user_id) then
    raise exception 'showcase accounts must be demo accounts' using errcode = '23514';
  end if;
  if not exists (select 1 from public.user_roles where user_id = new.user_id and role_key = new.role_key)
     or exists (select 1 from public.user_roles where user_id = new.user_id and role_key <> new.role_key) then
    raise exception 'showcase account needs exactly the role %', new.role_key using errcode = '23514';
  end if;
  return new;
end;
$$;
create trigger demo_showcase_check before insert or update on private.demo_showcase
  for each row execute function private.check_showcase_account();

create function private.is_showcase_user() returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (select 1 from private.demo_showcase where user_id = (select auth.uid()))
$$;
revoke all on function private.is_showcase_user() from public, anon, authenticated;

create function private.block_showcase_writes() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if auth.uid() is not null and private.is_showcase_user() then
    raise exception 'demo account is read-only' using errcode = 'RS451';
  end if;
  if tg_op = 'DELETE' then return old; end if;
  return new;
end;
$$;
revoke all on function private.block_showcase_writes() from public, anon, authenticated;

-- Schutz auf alle Tabellen legen (wiederholbar). Ausgenommen sind nur die
-- Zählstände der Rate-Limits: sie enthalten keine Inhalte und müssen weiter zählen.
create function private.protect_from_showcase() returns void
language plpgsql security definer set search_path = '' as $$
declare t record;
begin
  for t in
    select n.nspname, c.relname
      from pg_catalog.pg_class c join pg_catalog.pg_namespace n on n.oid = c.relnamespace
     where n.nspname in ('public', 'private') and c.relkind in ('r', 'p')
       and not (n.nspname = 'private' and c.relname = 'rate_limits')
       and not exists (select 1 from pg_catalog.pg_trigger g
                        where g.tgrelid = c.oid and g.tgname = 'aa_block_showcase_writes')
  loop
    execute format('create trigger aa_block_showcase_writes before insert or update or delete on %I.%I
                    for each row execute function private.block_showcase_writes()', t.nspname, t.relname);
  end loop;
end;
$$;
revoke all on function private.protect_from_showcase() from public, anon, authenticated;
select private.protect_from_showcase();

-- Nur Server: Anmeldeadresse des Schaukontos einer Rolle (nie eines gesperrten Kontos).
create function public.demo_showcase_login(p_role text) returns text
language sql stable security definer set search_path = '' as $$
  select u.email::text
    from private.demo_showcase d
    join auth.users u on u.id = d.user_id
    join public.profiles p on p.id = d.user_id
   where d.role_key = p_role and p.is_demo and p.access_disabled_at is null
$$;
revoke all on function public.demo_showcase_login(text) from public, anon, authenticated;
grant execute on function public.demo_showcase_login(text) to service_role;

-- Ist das angemeldete Konto ein Schaukonto? (Hinweis in der Oberfläche)
create function public.is_demo_showcase() returns boolean
language sql stable security definer set search_path = '' as $$
  select private.is_showcase_user()
$$;
revoke all on function public.is_demo_showcase() from public, anon;
grant execute on function public.is_demo_showcase() to authenticated;

-- Die Prüfung vor dem Anlegen von Schülerkonten (danach arbeitet die Service-Rolle)
-- lehnt Schaukonten ebenfalls ab.
create or replace function public.can_add_students(p_class uuid)
returns jsonb language plpgsql stable security definer set search_path = '' as $$
declare v_class public.classes;
begin
  select * into v_class from public.classes where id = p_class;
  if not found or auth.uid() is null or private.is_showcase_user()
     or not private.can_manage_class(p_class) or v_class.archived_at is not null then
    return jsonb_build_object('ok', false);
  end if;
  return jsonb_build_object('ok', true, 'is_demo', private.school_is_demo(v_class.school_id));
end;
$$;
