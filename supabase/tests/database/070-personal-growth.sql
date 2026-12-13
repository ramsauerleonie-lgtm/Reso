-- Phase 6: Check-ins, Reflexionsbuch, Ziele, Stärken, Einzelfreigaben, Zugriffsprotokoll, Punkte/Abzeichen.
begin;
select plan(57);

-- Aufbau (alle Namen fiktiv) -----------------------------------------------------
select tests.create_user('admin6@example.test');
select tests.grant_role(tests.user_id('admin6@example.test'), 'super_admin');
select tests.create_user('support6@example.test');
select tests.grant_role(tests.user_id('support6@example.test'), 'support');
select tests.create_user('lehrer6a@example.test');
select tests.grant_role(tests.user_id('lehrer6a@example.test'), 'teacher');
select tests.create_user('lehrer6b@example.test');
select tests.grant_role(tests.user_id('lehrer6b@example.test'), 'teacher');
select tests.create_user('eltern6@example.test', 'parent');
select tests.create_user('privat6@example.test', 'private_participant');
select tests.create_user('s61@students.invalid', null, 'schueler.sechs.eins');
select tests.create_user('s62@students.invalid', null, 'schueler.sechs.zwei');

create temp table f (k text primary key, id uuid);
grant select on f to authenticated, service_role, anon;
insert into f values
  ('school', gen_random_uuid()), ('class_a', gen_random_uuid()), ('class_b', gen_random_uuid()),
  ('c1', gen_random_uuid()), ('c2', gen_random_uuid()), ('j1', gen_random_uuid()), ('g1', gen_random_uuid());
create function pg_temp.f(p text) returns uuid language sql stable as $$ select id from f where k = p $$;

insert into schools (id, name) values (pg_temp.f('school'), 'Testschule Sechs');
insert into school_memberships (school_id, user_id, member_role) values
  (pg_temp.f('school'), tests.user_id('lehrer6a@example.test'), 'teacher'),
  (pg_temp.f('school'), tests.user_id('lehrer6b@example.test'), 'teacher');
insert into classes (id, school_id, name, created_by) values
  (pg_temp.f('class_a'), pg_temp.f('school'), '6a', tests.user_id('lehrer6a@example.test')),
  (pg_temp.f('class_b'), pg_temp.f('school'), '6b', tests.user_id('lehrer6b@example.test'));
insert into class_teachers (class_id, teacher_id, is_owner) values
  (pg_temp.f('class_a'), tests.user_id('lehrer6a@example.test'), true),
  (pg_temp.f('class_b'), tests.user_id('lehrer6b@example.test'), true);
insert into class_memberships (class_id, student_id, status) values
  (pg_temp.f('class_a'), tests.user_id('s61@students.invalid'), 'active'),
  (pg_temp.f('class_b'), tests.user_id('s62@students.invalid'), 'active');
insert into parent_student_links (parent_id, student_id)
  values (tests.user_id('eltern6@example.test'), tests.user_id('s61@students.invalid'));

-- Check-ins ---------------------------------------------------------------------
select tests.authenticate_as('s61@students.invalid');
select lives_ok($$
  insert into checkins (id, energy, calm, connection, confidence, note_enc, reflection_enc, topics)
  values (pg_temp.f('c1'), 4, 3, 5, 2, 'rv1.k1.AAAAAAAAAAAAAAAA.bm90aXo', 'rv1.k1.BBBBBBBBBBBBBBBB.cmVmbGV4', '{school,self}')
$$, 'Schüler:in speichert einen Check-in (verschlüsselte Texte)');
select is((select user_id from checkins where id = pg_temp.f('c1')), tests.user_id('s61@students.invalid'),
  'Eigentümer:in wird aus der Sitzung gesetzt');
select throws_ok($$ insert into checkins (energy, note_enc) values (3, 'Mir geht es heute nicht gut') $$,
  '23514', null, 'Klartext wird in verschlüsselten Spalten abgelehnt');
select throws_ok($$ insert into checkins (topics) values ('{}') $$, '23514', null, 'Leerer Check-in wird abgelehnt');
select throws_ok($$ insert into checkins (energy) values (6) $$, '23514', null, 'Skala nur 1–5');
select throws_ok($$ insert into checkins (topics) values ('{party}') $$, '23514', null, 'Nur vorgesehene Themen');
select throws_ok($$ insert into checkins (user_id, energy) values (tests.user_id('s62@students.invalid'), 3) $$,
  '42501', null, 'Kein Check-in im Namen anderer');
select lives_ok($$ update checkins set energy = 5, topics = '{friends}' where id = pg_temp.f('c1') $$,
  'Eigener Check-in ist änderbar');
select throws_ok($$ update checkins set user_id = tests.user_id('s62@students.invalid') where id = pg_temp.f('c1') $$,
  '42501', null, 'Eigentümer:in ist nicht änderbar');
select throws_ok($$ update checkins set created_at = now() - interval '9 days' where id = pg_temp.f('c1') $$,
  '42501', null, 'Zeitpunkt ist nicht änderbar');
select lives_ok($$
  insert into checkins (id, energy) values (pg_temp.f('c2'), 3);
  insert into journal_entries (id, kind, title_enc, body_enc)
  values (pg_temp.f('j1'), 'success', 'rv1.k1.CCCCCCCCCCCCCCCC.dGl0ZWw', 'rv1.k1.DDDDDDDDDDDDDDDD.dGV4dA')
$$, 'Reflexionsbuch-Eintrag gespeichert');
select throws_ok($$ insert into journal_entries (body_enc) values ('Klartext') $$, '23514', null,
  'Reflexionsbuch nimmt keinen Klartext an');
select throws_ok($$ insert into journal_entries (kind, body_enc) values ('diagnose', 'rv1.k1.DDDDDDDDDDDDDDDD.dGV4dA') $$,
  '23514', null, 'Nur vorgesehene Eintragsarten');

-- Niemand außer der Eigentümer:in liest mit -------------------------------------------
select tests.authenticate_as('s62@students.invalid');
select is((select count(*)::int from checkins), 0, 'Andere Schüler:in sieht keine Check-ins');
select is((select count(*)::int from journal_entries), 0, 'Andere Schüler:in sieht kein Reflexionsbuch');
select tests.authenticate_as('lehrer6a@example.test');
select is((select count(*)::int from checkins), 0, 'Klassenlehrkraft sieht ohne Freigabe keine Check-ins');
select is((select count(*)::int from journal_entries), 0, 'Klassenlehrkraft sieht kein Reflexionsbuch');
select tests.authenticate_as('eltern6@example.test');
select is((select count(*)::int from checkins), 0, 'Eltern sehen keine Check-ins');
select is((select count(*)::int from journal_entries), 0, 'Eltern sehen kein Reflexionsbuch');
select tests.authenticate_as('admin6@example.test');
select is((select count(*)::int from checkins), 0, 'Super-Admin sieht keine Check-ins');
select is((select count(*)::int from journal_entries), 0, 'Super-Admin sieht kein Reflexionsbuch');
select tests.authenticate_as('support6@example.test');
select is((select count(*)::int from checkins), 0, 'Support sieht keine Check-ins');
select tests.authenticate_as_anon();
select throws_ok($$ select count(*) from checkins $$, '42501', null, 'anon hat keinen Zugriff');

-- Teilen -------------------------------------------------------------------------
select tests.authenticate_as('s61@students.invalid');
select results_eq($$ select teacher_id from my_share_targets() $$,
  $$ values (tests.user_id('lehrer6a@example.test')) $$, 'Teilen nur mit Lehrkräften der eigenen aktiven Klasse');
select throws_ok($$ select share_entry('checkin', pg_temp.f('c1'), tests.user_id('lehrer6b@example.test')) $$,
  '42501', null, 'Teilen mit fremder Lehrkraft abgelehnt');
select throws_ok($$ select share_entry('checkin', pg_temp.f('c1'), tests.user_id('eltern6@example.test')) $$,
  '42501', null, 'Teilen mit Eltern nicht möglich');
select isnt(share_entry('checkin', pg_temp.f('c1'), tests.user_id('lehrer6a@example.test')), null,
  'Einzelner Check-in mit der Lehrkraft geteilt');
select is(share_entry('checkin', pg_temp.f('c1'), tests.user_id('lehrer6a@example.test')),
  (select id from entry_shares where checkin_id = pg_temp.f('c1')), 'Erneutes Teilen erzeugt keine Doppelung');

select tests.authenticate_as('s62@students.invalid');
select throws_ok($$ select share_entry('checkin', pg_temp.f('c1'), tests.user_id('lehrer6b@example.test')) $$,
  '42501', null, 'Fremde Einträge können nicht geteilt werden');

select tests.authenticate_as('lehrer6a@example.test');
select is((select count(*)::int from shared_with_me()), 1, 'Lehrkraft sieht genau die geteilte Freigabe');
select is((select count(*)::int from checkins), 0, 'Auch mit Freigabe kein direkter Tabellenzugriff');
select is((select count(*)::int from entry_shares), 0, 'Lehrkraft liest Freigaben nur über die Funktion');
select is((select energy from open_shared_entry((select share_id from shared_with_me() limit 1))), 5::smallint,
  'Lehrkraft öffnet den geteilten Check-in');
select is((select reflection_enc from open_shared_entry((select share_id from shared_with_me() limit 1))),
  'rv1.k1.BBBBBBBBBBBBBBBB.cmVmbGV4', 'Texte bleiben verschlüsselt (Entschlüsselung nur im Server)');
select is((select count(*)::int from entry_access_log), 0, 'Lehrkraft sieht das Zugriffsprotokoll nicht');

select tests.authenticate_as('lehrer6b@example.test');
select is((select count(*)::int from shared_with_me()), 0, 'Andere Lehrkraft sieht nichts');
select throws_ok($$ select * from open_shared_entry((select id from f where k = 'c1')) $$, '42501', null,
  'Fremde Lehrkraft kann keine Freigabe öffnen');

select tests.authenticate_as('s61@students.invalid');
select is((select count(*)::int from entry_access_log), 2, 'Eigentümer:in sieht jeden Abruf im Protokoll');
select is((my_privacy_overview() ->> 'shared')::int, 1, 'Übersicht zählt geteilte Einträge');
select is((my_privacy_overview() ->> 'checkins')::int, 2, 'Übersicht zählt eigene Check-ins');

-- Widerruf, Klassenaustritt, „Immer privat“
select tests.authenticate_as('lehrer6a@example.test');
select revoke_share((select share_id from shared_with_me() limit 1));
select is((select count(*)::int from shared_with_me()), 1, 'Lehrkraft kann eine Freigabe nicht selbst widerrufen');
select tests.authenticate_as('s61@students.invalid');
select revoke_share((select id from entry_shares where checkin_id = pg_temp.f('c1')));
select tests.authenticate_as('lehrer6a@example.test');
select is((select count(*)::int from shared_with_me()), 0, 'Nach Widerruf keine Freigabe mehr');

select tests.authenticate_as('s61@students.invalid');
select share_entry('journal', pg_temp.f('j1'), tests.user_id('lehrer6a@example.test'));
select tests.clear_authentication();
update class_memberships set status = 'removed' where student_id = tests.user_id('s61@students.invalid');
select tests.authenticate_as('lehrer6a@example.test');
select is((select count(*)::int from shared_with_me()), 0, 'Nach Klassenaustritt endet der Zugriff');
select tests.clear_authentication();
update class_memberships set status = 'active' where student_id = tests.user_id('s61@students.invalid');

select tests.authenticate_as('s61@students.invalid');
update user_preferences set sharing_mode = 'always_private' where user_id = tests.user_id('s61@students.invalid');
select is((select count(*)::int from my_share_targets()), 0, '„Immer privat“ blendet Teilen aus');
select throws_ok($$ select share_entry('checkin', pg_temp.f('c2'), tests.user_id('lehrer6a@example.test')) $$,
  '42501', null, '„Immer privat“ sperrt Teilen auch serverseitig');

select tests.authenticate_as('privat6@example.test');
select is((select count(*)::int from my_share_targets()), 0, 'Private Teilnehmer:innen haben keine Lehrkraft-Freigabe');

-- Grenzen ------------------------------------------------------------------------
select tests.authenticate_as('s62@students.invalid');
select lives_ok($$ insert into checkins (energy) select 3 from generate_series(1, 10) $$, '10 Check-ins pro Tag möglich');
select throws_ok($$ insert into checkins (energy) values (3) $$, 'RS429', null, 'Danach greift die Tagesgrenze');

-- Ziele, Stärken, Punkte ----------------------------------------------------------
select tests.authenticate_as('s61@students.invalid');
select lives_ok($$
  insert into personal_goals (id, title) values (pg_temp.f('g1'), 'Jeden Tag kurz lesen');
  insert into goal_steps (goal_id, label) values (pg_temp.f('g1'), 'Buch aussuchen');
  insert into personal_traits (kind, label) values ('strength', 'Zuhören'), ('interest', 'Musik')
$$, 'Ziel, Schritt, Stärke und Interesse gespeichert');
update personal_goals set status = 'achieved' where id = pg_temp.f('g1');
update personal_goals set status = 'active' where id = pg_temp.f('g1');
update personal_goals set status = 'achieved' where id = pg_temp.f('g1');
select is((select count(*)::int from goal_events), 1, 'Ein Ziel zählt nur einmal als erreicht');
delete from personal_goals where id = pg_temp.f('g1');
select is((select count(*)::int from goal_events), 1, 'Löschen eines erreichten Ziels nimmt nichts weg (keine Abzüge)');

select tests.authenticate_as('s62@students.invalid');
select throws_ok($$ insert into personal_goals (user_id, title) values (tests.user_id('s61@students.invalid'), 'x') $$,
  '42501', null, 'Keine Ziele im Namen anderer');
select is((select count(*)::int from personal_traits), 0, 'Stärken anderer bleiben privat');

-- Lernaktivität: Modul 3 (zwei Pflichteinheiten) + eine Übung aus Modul 1 (Demo-Inhalte aus dem Seed)
select tests.clear_authentication();
insert into learning_events (user_id, content_id, kind) values
  (tests.user_id('s61@students.invalid'), '00000000-0000-4000-f000-000000000301', 'completed'),
  (tests.user_id('s61@students.invalid'), '00000000-0000-4000-f000-000000000301', 'completed'),
  (tests.user_id('s61@students.invalid'), '00000000-0000-4000-f000-000000000302', 'completed'),
  (tests.user_id('s61@students.invalid'), '00000000-0000-4000-f000-000000000104', 'completed');
select tests.authenticate_as('s61@students.invalid');
select is((my_achievements() ->> 'points')::int, 3 * 10 + 1 * 25 + 1 * 20,
  'Punkte aus Einheiten, Modulen und erreichten Zielen (doppelte Abschlüsse zählen einmal)');
select is((my_achievements() #>> '{counts,exercises}')::int, 1, 'Übungen werden gezählt');
select isnt((select b ->> 'earned_at' from jsonb_array_elements(my_achievements() -> 'badges') b
              where b ->> 'key' = 'first_module'), null, 'Abzeichen „erstes Modul“ erreicht');
select tests.authenticate_as('s62@students.invalid');
select is((my_achievements() ->> 'points')::int, 0, 'Check-ins bringen keine Punkte');

select * from finish();
rollback;
