-- Strukturelle Sicherheitsprüfungen über das gesamte Schema.
begin;
select plan(9);

select is(
  (select array_agg(c.relname order by c.relname)
     from pg_class c join pg_namespace n on n.oid = c.relnamespace
    where n.nspname = 'public' and c.relkind = 'r' and not c.relrowsecurity),
  null,
  'Jede Tabelle in public hat RLS aktiviert'
);

select is(
  (select array_agg(distinct table_name::text order by table_name::text)
     from information_schema.role_table_grants
    where table_schema = 'public' and grantee = 'anon'),
  null,
  'anon hat keinerlei Tabellenrechte in public'
);

select is(
  (select array_agg(p.proname::text order by p.proname)
     from pg_proc p join pg_namespace n on n.oid = p.pronamespace
    where n.nspname in ('public', 'private') and p.prosecdef
      and not exists (select 1 from unnest(coalesce(p.proconfig, '{}')) cfg where cfg like 'search_path=%')),
  null,
  'Alle SECURITY-DEFINER-Funktionen haben einen festen search_path'
);

select is(
  (select array_agg(p.proname::text order by p.proname)
     from pg_proc p join pg_namespace n on n.oid = p.pronamespace
    where n.nspname = 'public' and has_function_privilege('anon', p.oid, 'execute')),
  null,
  'anon darf keine Funktion in public ausführen'
);

select is(
  (select array_agg(p.proname::text order by p.proname)
     from pg_proc p join pg_namespace n on n.oid = p.pronamespace
    where n.nspname = 'public'
      and p.proname in ('check_class_code', 'register_student_join', 'consume_student_access_code', 'rate_limit_hit')
      and has_function_privilege('authenticated', p.oid, 'execute')),
  null,
  'Server-Funktionen (Codes prüfen, Rate-Limit) sind für angemeldete Konten gesperrt'
);

select is(
  (select array_agg(c.relname::text order by c.relname)
     from pg_class c join pg_namespace n on n.oid = c.relnamespace
    where n.nspname = 'private' and c.relkind = 'r'
      and (has_table_privilege('authenticated', c.oid, 'select') or has_table_privilege('anon', c.oid, 'select'))),
  null,
  'Interne Tabellen (Codes, Secrets, Rate-Limits) sind nicht lesbar'
);

select ok(
  not has_table_privilege('authenticated', 'public.user_roles', 'insert')
  and not has_table_privilege('authenticated', 'public.user_roles', 'update')
  and not has_table_privilege('authenticated', 'public.user_roles', 'delete'),
  'user_roles ist für angemeldete Konten nicht beschreibbar'
);

select is(
  (select array_agg(c.relname order by c.relname)
     from pg_class c join pg_namespace n on n.oid = c.relnamespace
    where n.nspname = 'public' and c.relkind in ('r', 'p')
      and (has_table_privilege('authenticated', c.oid, 'truncate')
           or has_table_privilege('authenticated', c.oid, 'trigger')
           or has_table_privilege('authenticated', c.oid, 'references')
           or (current_setting('server_version_num')::int >= 170000
               and has_table_privilege('authenticated', c.oid, 'maintain')))),
  null,
  'authenticated hat kein TRUNCATE/TRIGGER/REFERENCES/MAINTAIN (TRUNCATE umginge RLS)'
);

select is(
  (select array_agg(c.relname order by c.relname)
     from pg_class c join pg_namespace n on n.oid = c.relnamespace
    where n.nspname = 'public' and c.relkind = 'S'
      and (has_sequence_privilege('anon', c.oid, 'usage') or has_sequence_privilege('anon', c.oid, 'update'))),
  null,
  'anon hat keine Sequenzrechte in public'
);

select * from finish();
rollback;
