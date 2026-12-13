-- Mandantentrennung: Schulen, Klassen, Mitgliedschaften, Eltern, Demo-Isolation.
begin;
select plan(27);

-- Aufbau: zwei echte Schulen, eine Demo-Schule (alle Namen fiktiv) ------------
select tests.create_user('admin@example.test');
select tests.grant_role(tests.user_id('admin@example.test'), 'super_admin');
select tests.create_user('lehrer-a@example.test');
select tests.grant_role(tests.user_id('lehrer-a@example.test'), 'teacher');
select tests.create_user('lehrer-a2@example.test');
select tests.grant_role(tests.user_id('lehrer-a2@example.test'), 'teacher');
select tests.create_user('lehrer-b@example.test');
select tests.grant_role(tests.user_id('lehrer-b@example.test'), 'teacher');
select tests.create_user('demo-lehrer@example.test', null, null, true);
select tests.grant_role(tests.user_id('demo-lehrer@example.test'), 'teacher');
select tests.create_user('s1@students.invalid', null, 'schueler.eins');
select tests.create_user('s2@students.invalid', null, 'schueler.zwei');
select tests.create_user('s3@students.invalid', null, 'schueler.drei');
select tests.create_user('demo-s@students.invalid', null, 'demo.schueler', true);
select tests.create_user('eltern1@example.test', 'parent');
select tests.create_user('schuladmin-a@example.test');

select tests.authenticate_as('admin@example.test');
create temp table ids as
select admin_create_school('Testschule Ahorn') as school_a,
       admin_create_school('Testschule Birke') as school_b,
       admin_create_school('Demo-Schule Bergblick', 'AT', true) as school_demo;
grant select on ids to authenticated, service_role;
select tests.clear_authentication();

select tests.grant_role(tests.user_id('schuladmin-a@example.test'), 'school_admin', (select school_a from ids));
insert into school_memberships (school_id, user_id, member_role) values
  ((select school_a from ids), tests.user_id('lehrer-a@example.test'), 'teacher'),
  ((select school_a from ids), tests.user_id('lehrer-a2@example.test'), 'teacher'),
  ((select school_b from ids), tests.user_id('lehrer-b@example.test'), 'teacher'),
  ((select school_demo from ids), tests.user_id('demo-lehrer@example.test'), 'teacher');

-- Klassen anlegen -------------------------------------------------------------
select tests.authenticate_as('lehrer-a@example.test');
select lives_ok($$ create temp table cls_a as select create_class((select school_a from ids), '7b', '7', '2026/27') as id $$,
  'Lehrkraft legt Klasse in der eigenen Schule an');
select throws_ok($$ select create_class((select school_b from ids), 'Fremd') $$,
  '42501', null, 'Keine Klasse in fremder Schule');
select tests.clear_authentication();
grant select on cls_a to authenticated, service_role;

select tests.authenticate_as('lehrer-b@example.test');
create temp table cls_b as select create_class((select school_b from ids), '8a') as id;
select tests.clear_authentication();
grant select on cls_b to authenticated, service_role;

-- Mitgliedschaften (direkt angelegt; der Beitritt per Code wird in 040 getestet)
insert into class_memberships (class_id, student_id, status) values
  ((select id from cls_a), tests.user_id('s1@students.invalid'), 'active'),
  ((select id from cls_a), tests.user_id('s2@students.invalid'), 'pending'),
  ((select id from cls_b), tests.user_id('s3@students.invalid'), 'active');
insert into school_memberships (school_id, user_id, member_role) values
  ((select school_a from ids), tests.user_id('s1@students.invalid'), 'student'),
  ((select school_b from ids), tests.user_id('s3@students.invalid'), 'student');
insert into parent_student_links (parent_id, student_id)
values (tests.user_id('eltern1@example.test'), tests.user_id('s1@students.invalid'));

-- Lehrkraft A ------------------------------------------------------------------
select tests.authenticate_as('lehrer-a@example.test');
select is((select array_agg(name) from classes), array['7b'], 'Lehrkraft A sieht nur die eigene Klasse');
select is((select count(*)::int from schools), 1, 'Lehrkraft A sieht nur die eigene Schule');
select is((select array_agg(username::text order by username) from profiles where account_kind = 'student'),
  array['schueler.eins', 'schueler.zwei'], 'Lehrkraft A sieht eigene (auch angefragte) Schüler:innen, keine fremden');
select is((select count(*)::int from class_memberships), 2, 'Lehrkraft A sieht nur Mitgliedschaften der eigenen Klasse');
select ok(exists (select 1 from profiles where id = tests.user_id('lehrer-a2@example.test')),
  'Lehrkräfte derselben Schule sehen einander');
select ok(not exists (select 1 from profiles where id = tests.user_id('lehrer-b@example.test')),
  'Lehrkräfte anderer Schulen sind unsichtbar');
select is((select count(*)::int from parent_student_links), 0, 'Lehrkraft sieht keine Eltern-Verknüpfungen');

select throws_ok($$ update classes set name = 'direkt' where id = (select id from cls_a) $$,
  '42501', null, 'Klassen sind nicht direkt änderbar (nur per RPC mit Audit)');
select throws_ok($$ select update_class((select id from cls_b), 'gehackt', null, null, null, null) $$,
  '42501', null, 'Fremde Klasse kann nicht umbenannt werden');
select lives_ok($$ select update_class((select id from cls_a), '7c', '7', '2026/27', null, null) $$,
  'Lehrkraft benennt eigene Klasse um');
select throws_ok($$ update classes set school_id = (select school_b from ids) where id = (select id from cls_a) $$,
  '42501', null, 'Schulzuordnung einer Klasse ist nicht änderbar');
select throws_ok($$ insert into class_memberships (class_id, student_id, status)
                    values ((select id from cls_a), tests.user_id('s3@students.invalid'), 'active') $$,
  '42501', null, 'Lehrkraft kann Schüler:innen nicht direkt in Klassen eintragen');

select is(decide_join_request((select id from class_memberships where student_id = tests.user_id('s2@students.invalid')), true),
  'active', 'Lehrkraft bestätigt Beitrittsanfrage');
select tests.clear_authentication();
select is((select name from classes where id = (select id from cls_b)), '8a', 'Fremde Klasse blieb unverändert');
select ok(exists (select 1 from school_memberships where user_id = tests.user_id('s2@students.invalid')
  and school_id = (select school_a from ids) and status = 'active'), 'Bestätigung legt Schulmitgliedschaft an');

-- Lehrkraft B kann nicht über fremde Anfragen entscheiden
insert into class_memberships (class_id, student_id) values ((select id from cls_a), tests.user_id('s3@students.invalid'));
select tests.authenticate_as('lehrer-b@example.test');
select throws_ok($$ select decide_join_request((select id from class_memberships
                      where student_id = tests.user_id('s3@students.invalid') and class_id = (select id from cls_a)), true) $$,
  '42501', null, 'Fremde Lehrkraft kann Anfrage nicht entscheiden');

-- Schüler:innen ----------------------------------------------------------------
select tests.authenticate_as('s1@students.invalid');
select is((select count(*)::int from profiles where account_kind = 'student'), 1,
  'Schüler:innen sehen keine Mitschüler:innen');
select ok(exists (select 1 from profiles where id = tests.user_id('lehrer-a@example.test')),
  'Schüler:innen sehen die Lehrkraft ihrer Klasse');
select is((select array_agg(name) from classes), array['7c'], 'Schüler:in sieht nur die eigene Klasse');

-- Eltern -----------------------------------------------------------------------
select tests.authenticate_as('eltern1@example.test');
select is((select array_agg(username::text) from profiles where account_kind = 'student'),
  array['schueler.eins'], 'Eltern sehen nur das verknüpfte Kind');
select is((select count(*)::int from classes), 0, 'Eltern sehen keine Klassen');

-- Schuladministration ----------------------------------------------------------
select tests.authenticate_as('schuladmin-a@example.test');
select is((select count(*)::int from classes), 1, 'Schuladmin sieht Klassen der eigenen Schule');
select ok(not exists (select 1 from profiles where id = tests.user_id('s3@students.invalid')),
  'Schuladmin sieht keine Personen anderer Schulen');

-- Demo-Isolation ---------------------------------------------------------------
select tests.clear_authentication();
select throws_ok($$ insert into class_memberships (class_id, student_id)
                    values ((select id from cls_a), tests.user_id('demo-s@students.invalid')) $$,
  '42501', 'demo and real data must not be mixed', 'Demo-Konto kann keiner echten Klasse beitreten');
select throws_ok($$ insert into school_memberships (school_id, user_id, member_role)
                    values ((select school_demo from ids), tests.user_id('lehrer-a@example.test'), 'teacher') $$,
  '42501', 'demo and real data must not be mixed', 'Echtes Konto kann keiner Demo-Schule beitreten');

select * from finish();
rollback;
