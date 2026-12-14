-- Phase 4: Schul-/Klassenverwaltung, Schülerverwaltung, Importprotokoll, Lizenzen.
begin;
select plan(79);

-- Aufbau (alle Namen fiktiv) -----------------------------------------------------
select tests.create_user('admin@example.test');
select tests.grant_role(tests.user_id('admin@example.test'), 'super_admin');
select tests.create_user('lizenz@example.test');
select tests.grant_role(tests.user_id('lizenz@example.test'), 'license_manager');
select tests.create_user('lehrer-a@example.test');
select tests.grant_role(tests.user_id('lehrer-a@example.test'), 'teacher');
select tests.create_user('lehrer-a2@example.test');
select tests.grant_role(tests.user_id('lehrer-a2@example.test'), 'teacher');
select tests.create_user('lehrer-b@example.test');
select tests.grant_role(tests.user_id('lehrer-b@example.test'), 'teacher');
select tests.create_user('schuladmin-a@example.test');
select tests.create_user('privat@example.test', 'private_participant');
select tests.create_user('demo-privat@example.test', 'private_participant', null, true);
select tests.create_user('s1@students.invalid', null, 'schueler.eins');
select tests.create_user('s2@students.invalid', null, 'schueler.zwei');
select tests.create_user('s3@students.invalid', null, 'schueler.drei');

select tests.authenticate_as('admin@example.test');
create temp table ids as
select admin_create_school('Testschule Ahorn', 'AT', false, 'Teststadt', 'secondary', 'Frau Test', 'kontakt@example.test') as school_a,
       admin_create_school('Testschule Birke') as school_b;
grant select on ids to authenticated, service_role;
select tests.clear_authentication();
select tests.grant_role(tests.user_id('schuladmin-a@example.test'), 'school_admin', (select school_a from ids));
insert into school_memberships (school_id, user_id, member_role) values
  ((select school_a from ids), tests.user_id('lehrer-a@example.test'), 'teacher'),
  ((select school_a from ids), tests.user_id('lehrer-a2@example.test'), 'teacher'),
  ((select school_b from ids), tests.user_id('lehrer-b@example.test'), 'teacher');

-- Schulen --------------------------------------------------------------------------
select is((select school_type from schools where id = (select school_a from ids)), 'secondary', 'Schultyp gespeichert');
select tests.authenticate_as('schuladmin-a@example.test');
select lives_ok($$ select update_school((select school_a from ids), 'Testschule Ahorn-Mitte', 'AT', 'Teststadt',
                    'secondary', 'Herr Test', null, false) $$, 'Schuladmin bearbeitet die eigene Schule');
select throws_ok($$ select update_school((select school_b from ids), 'X', null, null, null, null, null, false) $$,
  '42501', null, 'Schuladmin kann keine fremde Schule bearbeiten');
select throws_ok($$ update schools set name = 'direkt' where id = (select school_a from ids) $$,
  '42501', null, 'Schulen sind nicht direkt änderbar');
select throws_ok($$ select admin_create_school('Neue Schule') $$,
  '42501', null, 'Schuladmin kann keine neuen Schulen anlegen');
select tests.authenticate_as('lehrer-a@example.test');
select throws_ok($$ select update_school((select school_a from ids), 'X', null, null, null, null, null, false) $$,
  '42501', null, 'Lehrkraft kann Schuldaten nicht ändern');

-- Klassen --------------------------------------------------------------------------
create temp table cls as
select create_class((select school_a from ids), '7a', '7', '2026/27', date '2026-09-01', date '2027-07-01') as a,
       create_class((select school_a from ids), '7b', '7', '2026/27') as b;
select tests.clear_authentication();
grant select on cls to authenticated, service_role;
select tests.authenticate_as('lehrer-b@example.test');
create temp table cls_b as select create_class((select school_b from ids), '9c') as id;
select tests.clear_authentication();
grant select on cls_b to authenticated, service_role;

select tests.authenticate_as('lehrer-a@example.test');
select throws_ok($$ select create_class((select school_a from ids), 'X', null, null, date '2027-01-01', date '2026-01-01') $$,
  '23514', null, 'Enddatum vor Startdatum wird abgelehnt');
select tests.clear_authentication();

insert into class_memberships (class_id, student_id, status) values
  ((select a from cls), tests.user_id('s1@students.invalid'), 'active'),
  ((select a from cls), tests.user_id('s2@students.invalid'), 'active'),
  ((select a from cls), tests.user_id('s3@students.invalid'), 'pending');

select tests.authenticate_as('lehrer-a@example.test');
create temp table jc as select * from create_class_join_code((select b from cls));
select lives_ok($$ select set_class_archived((select b from cls), true) $$, 'Lehrkraft archiviert eigene Klasse');
select tests.clear_authentication();
select ok((select revoked_at is not null from private.access_codes where id = (select code_id from jc)),
  'Archivieren widerruft den Klassencode');
select tests.authenticate_as('lehrer-b@example.test');
select throws_ok($$ select set_class_archived((select a from cls), true) $$, '42501', null,
  'Fremde Lehrkraft kann nicht archivieren');
select throws_ok($$ select delete_class((select b from cls), '7b') $$, '42501', null,
  'Fremde Lehrkraft kann nicht löschen');
select tests.authenticate_as('lehrer-a@example.test');
select throws_ok($$ select delete_class((select a from cls), '7a') $$, '55000', null,
  'Nur archivierte Klassen können gelöscht werden');
select throws_ok($$ select delete_class((select b from cls), 'falsch') $$, '22023', null,
  'Löschen verlangt den exakten Klassennamen');
select lives_ok($$ select set_class_archived((select b from cls), false) $$, 'Klasse wiederherstellen');
select lives_ok($$ select set_class_archived((select b from cls), true) $$, 'erneut archivieren');
select lives_ok($$ select delete_class((select b from cls), '7b') $$, 'Archivierte Klasse endgültig löschen');
select is((select count(*)::int from classes where id = (select b from cls)), 0, 'Klasse ist gelöscht');
select tests.clear_authentication();
select ok(exists (select 1 from audit_logs where action = 'classes.delete' and target_id = (select b from cls)),
  'Löschung ist protokolliert');

-- Von der Lehrkraft angelegte Schülerkonten ------------------------------------------
insert into auth.users (id, email, raw_app_meta_data, raw_user_meta_data) values
  (gen_random_uuid(), 'neu1@students.invalid', jsonb_build_object('account_kind', 'student', 'username', 'neu.eins',
     'created_by', tests.user_id('lehrer-a@example.test')), '{"display_name": "Neu Eins"}'),
  (gen_random_uuid(), 'neu2@students.invalid', jsonb_build_object('account_kind', 'student', 'username', 'neu.zwei',
     'created_by', tests.user_id('lehrer-a2@example.test')), '{"display_name": "Neu Zwei"}');
select is((select pin_set_at from profiles where username = 'neu.eins'), null, 'Angelegtes Konto hat noch keine PIN');
select isnt((select pin_set_at from profiles where username = 'schueler.eins'), null,
  'Selbst registriertes Konto hat eine PIN');

select tests.authenticate_as('lehrer-a@example.test');
select is((can_add_students((select a from cls)) ->> 'ok')::boolean, true, 'Lehrkraft darf Schüler:innen anlegen');
select tests.authenticate_as('lehrer-b@example.test');
select is((can_add_students((select a from cls)) ->> 'ok')::boolean, false, 'Fremde Lehrkraft darf es nicht');
select throws_ok($$ select enroll_created_student((select a from cls), tests.user_id('neu1@students.invalid')) $$,
  '42501', null, 'Fremde Lehrkraft kann kein Konto aufnehmen');
select tests.authenticate_as('lehrer-a@example.test');
select throws_ok($$ select enroll_created_student((select a from cls), tests.user_id('neu2@students.invalid')) $$,
  '42501', null, 'Nur die anlegende Lehrkraft kann das Konto aufnehmen');
select throws_ok($$ select enroll_created_student((select a from cls), tests.user_id('s3@students.invalid')) $$,
  '42501', null, 'Selbst registrierte Konten können nicht übernommen werden');
select lives_ok($$ select enroll_created_student((select a from cls), tests.user_id('neu1@students.invalid')) $$,
  'Lehrkraft nimmt angelegtes Konto auf');
select throws_ok($$ select enroll_created_student((select a from cls), tests.user_id('neu1@students.invalid')) $$,
  '42501', null, 'Konto kann nur einmal aufgenommen werden');
select is((select access_state from list_students((select a from cls)) where username = 'neu.eins'), 'no_access',
  'Zugangsstatus: noch kein Zugang');
create temp table sc as select * from create_student_access_code(tests.user_id('neu1@students.invalid'));
select is((select access_state from list_students((select a from cls)) where username = 'neu.eins'), 'code_open',
  'Zugangsstatus: Code offen');
select tests.clear_authentication();
grant select on sc to service_role;
select tests.authenticate_as_service();
select is((consume_student_access_code((select code from sc), 'test-ip') ->> 'ok')::boolean, true,
  'Erster Zugang mit Einmalcode');
select tests.authenticate_as('lehrer-a@example.test');
select is((select access_state from list_students((select a from cls)) where username = 'neu.eins'), 'active',
  'Zugangsstatus: aktiv');
select is((select count(*)::int from list_students()), 3, 'Schülerliste über alle Klassen (nur aktive)');
select ok(not exists (
  select 1 from information_schema.parameters p join information_schema.routines r on r.specific_name = p.specific_name
   where r.routine_name = 'list_students' and p.parameter_mode = 'OUT'
     and p.parameter_name ~ '(check|mood|reflection|emotion)'),
  'Schülerliste enthält keine Check-ins/Stimmungen');
select tests.authenticate_as('lehrer-b@example.test');
select throws_ok($$ select * from list_students((select a from cls)) $$, '42501', null,
  'Fremde Lehrkraft sieht die Schülerliste nicht');
select is((select count(*)::int from list_students()), 0, 'Fremde Lehrkraft: leere Gesamtliste');

-- Zugang sperren -------------------------------------------------------------------
select throws_ok($$ select set_student_access(tests.user_id('s1@students.invalid'), false) $$, '42501', null,
  'Fremde Lehrkraft kann keinen Zugang sperren');
select tests.authenticate_as('lehrer-a@example.test');
create temp table sc2 as select * from create_student_access_code(tests.user_id('s1@students.invalid'));
select lives_ok($$ select set_student_access(tests.user_id('s1@students.invalid'), false) $$, 'Zugang sperren');
select is((select access_state from list_students((select a from cls)) where username = 'schueler.eins'), 'disabled',
  'Zugangsstatus: gesperrt');
select throws_ok($$ select * from create_student_access_code(tests.user_id('s1@students.invalid')) $$, '55000', null,
  'Für gesperrte Konten gibt es keine Einmalcodes');
select tests.clear_authentication();
grant select on sc2 to service_role;
select tests.authenticate_as_service();
select is(consume_student_access_code((select code from sc2), 'test-ip') ->> 'reason', 'invalid',
  'Offene Codes werden beim Sperren ungültig');

-- Sammelcodes ----------------------------------------------------------------------
select tests.authenticate_as('lehrer-a@example.test');
select is((select count(*)::int from create_student_access_codes((select a from cls),
  array[tests.user_id('s1@students.invalid'), tests.user_id('s2@students.invalid'), tests.user_id('s3@students.invalid')])), 1,
  'Sammelcodes nur für aktive, nicht gesperrte Mitglieder der Klasse');
select lives_ok($$ select set_student_access(tests.user_id('s1@students.invalid'), true) $$, 'Zugang entsperren');

-- Verschieben ------------------------------------------------------------------------
create temp table c2 as select create_class((select school_a from ids), '7c') as id;
select tests.clear_authentication();
grant select on c2 to authenticated;
select tests.authenticate_as('lehrer-a@example.test');
select throws_ok($$ select move_student((select id from class_memberships where student_id = tests.user_id('s2@students.invalid')),
                    (select id from cls_b)) $$, '42501', null, 'Kein Verschieben in fremde Klassen');
select lives_ok($$ select move_student((select id from class_memberships where student_id = tests.user_id('s2@students.invalid')),
                    (select id from c2)) $$, 'Verschieben in eigene Klasse derselben Schule');
select is((select array_agg(status order by status) from class_memberships
            where student_id = tests.user_id('s2@students.invalid')), array['active', 'removed'],
  'Alte Mitgliedschaft entfernt, neue aktiv');

-- Übernahme ins neue Schuljahr -------------------------------------------------------
create temp table tr as select transfer_class((select id from c2), '8c', '2027/28') as id;
select is((select count(*)::int from class_memberships where class_id = (select id from tr) and status = 'active'), 1,
  'Übernahme übernimmt aktive Schüler:innen');
select isnt((select archived_at from classes where id = (select id from c2)), null, 'Alte Klasse ist archiviert');

-- Importprotokoll --------------------------------------------------------------------
select lives_ok($$ select log_student_import((select a from cls), 'csv', 3, 2, 1, 0, '[{"row": 3, "code": "duplicate"}]') $$,
  'Import wird protokolliert');
select tests.authenticate_as('lehrer-b@example.test');
select throws_ok($$ select log_student_import((select a from cls), 'csv', 1, 1, 0, 0) $$, '42501', null,
  'Kein Importprotokoll für fremde Klassen');
select is((select count(*)::int from student_imports), 0, 'Fremde Importprotokolle sind unsichtbar');

-- Produkte und Lizenzen -------------------------------------------------------------
select is((select count(*)::int from products where key = 'resonanz_basics'), 0,
  'Unveröffentlichter Entwurf „Resonanz Basics“ ist für Lehrkräfte unsichtbar');
select throws_ok($$ select admin_create_license((select id from products where key = 'mental_vacation'),
                    tests.user_id('lehrer-b@example.test')) $$, '42501', null, 'Lehrkraft kann keine Lizenzen anlegen');

select tests.authenticate_as('lizenz@example.test');
create temp table lic as
select admin_create_license((select id from products where key = 'school_of_joy_de'), null, (select school_a from ids),
         now(), 12, 2, 'TEST-0001') as school_a,
       admin_create_license((select id from products where key = 'school_of_joy_de'), null, (select school_b from ids)) as school_b;
select throws_ok($$ select admin_create_license((select id from products where key = 'mental_vacation'),
                    tests.user_id('s1@students.invalid')) $$, '23514', null, 'Schüler:innen können keine Lizenz besitzen');
select tests.clear_authentication();
grant select on lic to authenticated, service_role;

select tests.authenticate_as('lehrer-a@example.test');
select is((select array_agg(id) from licenses), array[(select school_a from lic)], 'Lehrkraft sieht nur Lizenzen der eigenen Schule');
select throws_ok($$ select set_class_product((select a from cls), (select school_b from lic), true) $$, '42501', null,
  'Fremde Schullizenz kann nicht freigeschaltet werden');
select lives_ok($$ select set_class_product((select a from cls), (select school_a from lic), true) $$,
  'Schullizenz für eigene Klasse freischalten');
select is((select seats_used from license_overview where id = (select school_a from lic)), 2, 'Plätze werden gezählt');
select throws_ok($$ select decide_join_request((select id from class_memberships
                     where student_id = tests.user_id('s3@students.invalid')), true) $$, 'RS409', null,
  'Platzgrenze verhindert weitere Bestätigungen');
select is((select enabled from list_class_products((select a from cls)) where license_id = (select school_a from lic)), true,
  'Produktliste zeigt die Freischaltung');
select tests.clear_authentication();
select ok(private.has_product_access((select id from products where key = 'school_of_joy_de'), tests.user_id('s2@students.invalid')) = false
      and private.has_product_access((select id from products where key = 'school_of_joy_de'), tests.user_id('s1@students.invalid')),
  'Produktzugang nur für aktive Mitglieder freigeschalteter Klassen');

select tests.authenticate_as('lizenz@example.test');
select lives_ok($$ select admin_update_license((select school_a from lic), 'suspended',
                    (select ends_at from licenses where id = (select school_a from lic)), 2, 'Testnotiz') $$,
  'Lizenz deaktivieren');
select tests.clear_authentication();
select ok(not private.has_product_access((select id from products where key = 'school_of_joy_de'), tests.user_id('s1@students.invalid')),
  'Deaktivierte Lizenz sperrt den Inhalt');
select tests.authenticate_as('lizenz@example.test');
select throws_ok($$ select admin_update_license((select school_a from lic), 'pending', now() + interval '1 year', 2, null) $$,
  '22023', null, 'Aktive Lizenz kann nicht auf „pending“ gesetzt werden');
select admin_update_license((select school_a from lic), 'active', (select ends_at from licenses where id = (select school_a from lic)), 2, null);
select tests.clear_authentication();
update licenses set starts_at = now() - interval '1 year', ends_at = now() - interval '1 minute'
 where id = (select school_a from lic);
select is((select private.license_state_by_id((select school_a from lic))), 'expired', 'Abgelaufene Lizenz');
select ok(not private.has_product_access((select id from products where key = 'school_of_joy_de'), tests.user_id('s1@students.invalid')),
  'Abgelaufene Lizenz sperrt den Inhalt');
select ok(exists (select 1 from profiles where id = tests.user_id('s1@students.invalid')), 'Konto bleibt bei Ablauf bestehen');
select tests.authenticate_as('lizenz@example.test');
select cmp_ok(admin_renew_license((select school_a from lic), 12), '>', now() + interval '11 months', 'Lizenz verlängern');
select tests.clear_authentication();
select ok(private.has_product_access((select id from products where key = 'school_of_joy_de'), tests.user_id('s1@students.invalid')),
  'Verlängerte Lizenz gibt den Inhalt wieder frei');

-- Aktivierungscodes -------------------------------------------------------------------
select tests.authenticate_as('lizenz@example.test');
create temp table ac as select * from admin_create_license_codes((select id from products where key = 'mental_vacation'), 2, 12);
select tests.clear_authentication();
grant select on ac to authenticated;
select matches((select min(code) from ac), '^[ABCDEFGHJKLMNPQRSTUVWXYZ2-9]{16}$', 'Aktivierungscode: 16 Zeichen');
select is((select count(*)::int from licenses where id in (select license_id from ac) and status = 'pending'), 2,
  'Vorbereitete Lizenzen ohne Inhaber:in');

select tests.authenticate_as('s1@students.invalid');
select is(redeem_license_code((select min(code) from ac)) ->> 'reason', 'not_allowed', 'Schüler:innen lösen keine Lizenzcodes ein');
select tests.authenticate_as('demo-privat@example.test');
select is(redeem_license_code((select min(code) from ac)) ->> 'reason', 'invalid', 'Demo-Konto kann echten Code nicht einlösen');
select tests.authenticate_as('privat@example.test');
select is((redeem_license_code((select min(code) from ac)) ->> 'ok')::boolean, true, 'Private:r Teilnehmer:in löst Code ein');
select is(redeem_license_code((select min(code) from ac)) ->> 'reason', 'invalid', 'Code ist nur einmal gültig');
select is((select state from license_overview where user_id = tests.user_id('privat@example.test')), 'active',
  'Eingelöste Lizenz ist aktiv und sichtbar');
select tests.clear_authentication();
select ok(private.has_product_access((select id from products where key = 'mental_vacation'), tests.user_id('privat@example.test')),
  'Eigene Lizenz gibt Produktzugang');

-- Erinnerungen ----------------------------------------------------------------------
update licenses set ends_at = now() + interval '5 days' where user_id = tests.user_id('privat@example.test');
select tests.authenticate_as('lizenz@example.test');
select throws_ok($$ select * from collect_license_reminders() $$, '42501', null, 'Erinnerungen nur serverseitig');
select tests.authenticate_as_service();
select is((select count(*)::int from collect_license_reminders() where threshold_days = 7), 1, 'Fällige Erinnerung wird geliefert');
select is((select count(*)::int from collect_license_reminders()), 0, 'Erinnerungen werden nicht doppelt geliefert');

select * from finish();
rollback;
