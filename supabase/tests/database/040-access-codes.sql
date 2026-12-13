-- Zugangscodes: zufällig, gehasht, ablaufend, einmalig, rate-limitiert.
begin;
select plan(35);

select tests.create_user('admin@example.test');
select tests.grant_role(tests.user_id('admin@example.test'), 'super_admin');
select tests.create_user('lehrer@example.test');
select tests.grant_role(tests.user_id('lehrer@example.test'), 'teacher');
select tests.create_user('fremd-lehrer@example.test');
select tests.grant_role(tests.user_id('fremd-lehrer@example.test'), 'teacher');
select tests.create_user('neu@example.test');
select tests.create_user('eltern@example.test', 'parent');
select tests.create_user('privat@example.test', 'private_participant');
select tests.create_user('s1@students.invalid', null, 'lena.wald');
select tests.create_user('s2@students.invalid', null, 'tom.berg');

select tests.authenticate_as('admin@example.test');
create temp table ids as
select admin_create_school('Testschule Linde') as school, admin_create_school('Testschule Ulme') as other;
select tests.clear_authentication();
grant select on ids to authenticated, service_role;
insert into school_memberships (school_id, user_id, member_role) values
  ((select school from ids), tests.user_id('lehrer@example.test'), 'teacher'),
  ((select other from ids), tests.user_id('fremd-lehrer@example.test'), 'teacher');

select tests.authenticate_as('lehrer@example.test');
create temp table cls as select create_class((select school from ids), '6a') as id;
select tests.clear_authentication();
grant select on cls to authenticated, service_role;

-- Klassencode erstellen --------------------------------------------------------
select tests.authenticate_as('fremd-lehrer@example.test');
select throws_ok($$ select * from create_class_join_code((select id from cls)) $$,
  '42501', null, 'Fremde Lehrkraft kann keinen Klassencode erstellen');

select tests.authenticate_as('lehrer@example.test');
create temp table c1 as select * from create_class_join_code((select id from cls), 24, 2);
select tests.clear_authentication();
grant select on c1 to authenticated, service_role;

select matches((select code from c1), '^[ABCDEFGHJKLMNPQRSTUVWXYZ2-9]{8}$', 'Klassencode: 8 Zeichen ohne verwechselbare Zeichen');
select ok((select expires_at from c1) between now() + interval '23 hours' and now() + interval '25 hours', 'Klassencode läuft ab');
select ok(not exists (select 1 from private.access_codes where code_hash ilike '%' || (select code from c1) || '%'),
  'Klartext-Code wird nirgends gespeichert');
select is((select code_hash from private.access_codes where id = (select code_id from c1)) ~ '^[0-9a-f]{64}$', true,
  'Code ist als HMAC-SHA-256 gespeichert');
select isnt((select code from c1), (select code from private.issue_code('class_join', 8, interval '1 hour', 1, (select id from cls))),
  'Codes sind zufällig');

select tests.authenticate_as('lehrer@example.test');
select is((select count(*)::int from list_class_join_codes((select id from cls))), 2, 'Lehrkraft sieht Code-Metadaten');
select ok(not exists (
  select 1 from information_schema.routines r
  join information_schema.parameters p on p.specific_name = r.specific_name
  where r.routine_name = 'list_class_join_codes' and p.parameter_mode = 'OUT' and p.parameter_name in ('code', 'code_hash')),
  'Code-Liste enthält weder Klartext noch Hash');

-- Prüfen und Beitreten (nur Server) ------------------------------------------
select throws_ok($$ select check_class_code((select code from c1), 'x') $$,
  '42501', null, 'Angemeldete Konten können Codes nicht direkt prüfen');
select tests.authenticate_as_anon();
select throws_ok($$ select check_class_code('ABCDEFGH', 'x') $$, '42501', null, 'anon kann Codes nicht direkt prüfen');

select tests.authenticate_as_service();
create temp table chk as select check_class_code(lower((select code from c1)) || ' ', 'client-1') as r;
select is((select r ->> 'ok' from chk), 'true', 'Gültiger Code (Kleinschreibung/Leerzeichen toleriert) wird erkannt');
select is((select r ->> 'class_name' from chk), '6a', 'Prüfung liefert Klassennamen');
select is((select array_agg(k order by k) from chk, jsonb_object_keys(r) k),
  array['class_id', 'class_name', 'code_id', 'is_demo', 'ok', 'school_name'],
  'Prüfung liefert keine Daten über Schüler:innen');
select is(check_class_code('ZZZZZZZZ', 'client-1') ->> 'reason', 'invalid', 'Falscher Code: neutrale Antwort');

select is(register_student_join((select code_id from c1), tests.user_id('s1@students.invalid')) ->> 'ok', 'true',
  'Beitrittsanfrage wird angelegt');
select is((select status from class_memberships where student_id = tests.user_id('s1@students.invalid')), 'pending',
  'Beitritt ist bis zur Bestätigung ausstehend');
select is(register_student_join((select code_id from c1), tests.user_id('s1@students.invalid')) ->> 'reason', 'already_requested',
  'Doppelte Anfrage wird erkannt');
select is(register_student_join((select code_id from c1), tests.user_id('s2@students.invalid')) ->> 'ok', 'true',
  'Zweite Anfrage innerhalb der Nutzungsgrenze');
select is(check_class_code((select code from c1), 'client-2') ->> 'reason', 'invalid',
  'Verbrauchter Code (max. Nutzungen) ist ungültig');

-- Rate-Limit: 10 Versuche je 10 Minuten und Client
select is((select count(*)::int from generate_series(1, 7) g where check_class_code('WRONG' || g, 'client-3') ->> 'reason' = 'invalid'),
  7, 'Fehlversuche innerhalb des Limits');
select is((select count(*)::int from generate_series(1, 5) g where check_class_code('WRONG' || g, 'client-3') ->> 'reason' = 'rate_limited'),
  2, 'Nach 10 Versuchen wird gesperrt');

-- Ablauf und Widerruf
select tests.clear_authentication();
create temp table c2 as select * from private.issue_code('class_join', 8, interval '1 hour', 5, (select id from cls));
update private.access_codes set expires_at = now() - interval '1 second' where id = (select code_id from c2);
create temp table c3 as select * from private.issue_code('class_join', 8, interval '1 hour', 5, (select id from cls));
grant select on c2, c3 to authenticated, service_role;
select tests.authenticate_as('lehrer@example.test');
select lives_ok($$ select revoke_access_code((select code_id from c3)) $$, 'Lehrkraft widerruft Code');
select tests.authenticate_as_service();
select is(check_class_code((select code from c2), 'client-4') ->> 'reason', 'invalid', 'Abgelaufener Code ist ungültig');
select is(check_class_code((select code from c3), 'client-4') ->> 'reason', 'invalid', 'Widerrufener Code ist ungültig');

-- Schüler-Einmalcode -----------------------------------------------------------
select tests.clear_authentication();
update class_memberships set status = 'active' where student_id = tests.user_id('s1@students.invalid');
select tests.authenticate_as('lehrer@example.test');
create temp table sc as select * from create_student_access_code(tests.user_id('s1@students.invalid'));
select throws_ok($$ select * from create_student_access_code(tests.user_id('s2@students.invalid')) $$,
  '42501', null, 'Kein Einmalcode für nicht bestätigte Schüler:innen');
select tests.clear_authentication();
grant select on sc to authenticated, service_role;
select tests.authenticate_as_service();
select is(consume_student_access_code((select code from sc), 'client-5') ->> 'username', 'lena.wald', 'Einmalcode meldet Schüler:in an');
select is(consume_student_access_code((select code from sc), 'client-5') ->> 'reason', 'invalid', 'Einmalcode ist nur einmal gültig');

-- Eltern-Verknüpfung -----------------------------------------------------------
select tests.authenticate_as('lehrer@example.test');
create temp table pc as select * from create_parent_link_code(tests.user_id('s1@students.invalid'));
select tests.clear_authentication();
grant select on pc to authenticated, service_role;
select tests.authenticate_as('privat@example.test');
select is(redeem_parent_link_code((select code from pc)) ->> 'reason', 'not_allowed', 'Nur Elternkonten können verknüpfen');
select tests.authenticate_as('eltern@example.test');
select is(redeem_parent_link_code((select code from pc)) ->> 'ok', 'true', 'Elternteil verknüpft sich per Code');
select is((select count(*)::int from profiles where account_kind = 'student'), 1, 'Elternteil sieht danach das Kind');

-- Einladungen ------------------------------------------------------------------
select tests.authenticate_as('lehrer@example.test');
select throws_ok($$ select * from create_invitation('teacher', (select school from ids)) $$,
  '42501', null, 'Lehrkraft ohne users.invite kann nicht einladen');
select tests.authenticate_as('admin@example.test');
create temp table inv as select * from create_invitation('teacher', (select school from ids), 7, 1, 'neu@example.test');
select tests.clear_authentication();
grant select on inv to authenticated, service_role;

select tests.authenticate_as('s2@students.invalid');
select is(redeem_invitation((select code from inv)) ->> 'reason', 'not_allowed', 'Schülerkonten können keine Einladung einlösen');
select tests.authenticate_as('privat@example.test');
select is(redeem_invitation((select code from inv)) ->> 'reason', 'invalid', 'An E-Mail gebundene Einladung gilt nur für diese Adresse');
select tests.authenticate_as('neu@example.test');
select is(redeem_invitation((select code from inv)) ->> 'role', 'teacher', 'Einladung vergibt die Lehrkraft-Rolle');
select ok(private.is_school_teacher((select school from ids)), 'Einladung legt Schulmitgliedschaft als Lehrkraft an');

select * from finish();
rollback;
