-- Phase 7: Community (Gruppen, Beiträge, Anonymität, Vorab-Moderation, Meldungen,
-- Blockieren, Einschränkungen) und Nachrichten (Klassenchat, 1:1-Regeln, Schulschalter).
begin;
select plan(94);

-- Aufbau (alle Namen fiktiv) -----------------------------------------------------
select tests.create_user('mod7@example.test');
select tests.grant_role(tests.user_id('mod7@example.test'), 'moderator');
select tests.create_user('lehrer7a@example.test');
select tests.grant_role(tests.user_id('lehrer7a@example.test'), 'teacher');
select tests.create_user('lehrer7a2@example.test');
select tests.grant_role(tests.user_id('lehrer7a2@example.test'), 'teacher');
select tests.create_user('lehrer7b@example.test');
select tests.grant_role(tests.user_id('lehrer7b@example.test'), 'teacher');
select tests.create_user('eltern7@example.test', 'parent');
select tests.create_user('eltern7x@example.test', 'parent');
select tests.create_user('privat7@example.test', 'private_participant');
select tests.create_user('s71@students.invalid', null, 'schueler.sieben.eins');
select tests.create_user('s72@students.invalid', null, 'schueler.sieben.zwei');
select tests.create_user('s73@students.invalid', null, 'schueler.sieben.drei');
select tests.create_user('s74@students.invalid', null, 'schueler.sieben.vier');
select tests.create_user('s7d@students.invalid', null, 'schueler.sieben.demo', true);

create temp table f (k text primary key, id uuid);
grant select, insert, update on f to authenticated, service_role, anon;
insert into f values
  ('school_a', gen_random_uuid()), ('school_b', gen_random_uuid()), ('school_d', gen_random_uuid()),
  ('a1', gen_random_uuid()), ('a2', gen_random_uuid()), ('b1', gen_random_uuid()), ('d1', gen_random_uuid());
create function pg_temp.f(p text) returns uuid language sql stable as $$ select id from f where k = p $$;
create function pg_temp.u(p text) returns uuid language sql stable as $$ select tests.user_id(p) $$;

insert into schools (id, name) values (pg_temp.f('school_a'), 'Testschule Sieben A'), (pg_temp.f('school_b'), 'Testschule Sieben B');
insert into schools (id, name, is_demo) values (pg_temp.f('school_d'), 'Demoschule Sieben', true);
insert into school_memberships (school_id, user_id, member_role) values
  (pg_temp.f('school_a'), pg_temp.u('lehrer7a@example.test'), 'teacher'),
  (pg_temp.f('school_a'), pg_temp.u('lehrer7a2@example.test'), 'teacher'),
  (pg_temp.f('school_b'), pg_temp.u('lehrer7b@example.test'), 'teacher');
insert into classes (id, school_id, name) values
  (pg_temp.f('a1'), pg_temp.f('school_a'), '7a'),
  (pg_temp.f('a2'), pg_temp.f('school_a'), '7b'),
  (pg_temp.f('b1'), pg_temp.f('school_b'), '7c'),
  (pg_temp.f('d1'), pg_temp.f('school_d'), '7d');
insert into class_teachers (class_id, teacher_id, is_owner) values
  (pg_temp.f('a1'), pg_temp.u('lehrer7a@example.test'), true),
  (pg_temp.f('a2'), pg_temp.u('lehrer7a2@example.test'), true),
  (pg_temp.f('b1'), pg_temp.u('lehrer7b@example.test'), true);
insert into class_memberships (class_id, student_id, status) values
  (pg_temp.f('a1'), pg_temp.u('s71@students.invalid'), 'active'),
  (pg_temp.f('a1'), pg_temp.u('s72@students.invalid'), 'active'),
  (pg_temp.f('a2'), pg_temp.u('s73@students.invalid'), 'active'),
  (pg_temp.f('b1'), pg_temp.u('s74@students.invalid'), 'active'),
  (pg_temp.f('d1'), pg_temp.u('s7d@students.invalid'), 'active');
insert into parent_student_links (parent_id, student_id)
  values (pg_temp.u('eltern7@example.test'), pg_temp.u('s71@students.invalid'));

insert into f select 'g_a1', id from community_groups where class_id = pg_temp.f('a1');
insert into f select 'g_a2', id from community_groups where class_id = pg_temp.f('a2');
insert into f select 'g_school_a', id from community_groups where kind = 'school' and school_id = pg_temp.f('school_a');
insert into f select 'g_global', id from community_groups where kind = 'students_global' and not is_demo;
insert into f select 'g_global_demo', id from community_groups where kind = 'students_global' and is_demo;
insert into f select 'g_teachers', id from community_groups where kind = 'teachers' and not is_demo;
insert into f select 'g_parents', id from community_groups where kind = 'parents' and not is_demo;
insert into f select 'c_a1', id from conversations where class_id = pg_temp.f('a1');

-- Automatisch angelegte Räume ---------------------------------------------------------
select ok(pg_temp.f('g_a1') is not null and pg_temp.f('g_school_a') is not null and pg_temp.f('c_a1') is not null,
  'Klassen- und Schulgruppe sowie Klassenchat werden automatisch angelegt');
select is((select is_demo from community_groups where class_id = pg_temp.f('d1')), true,
  'Gruppen von Demo-Schulen sind als Demo gekennzeichnet');
select is((select moderation_mode from community_groups where id = pg_temp.f('g_global')), 'pre',
  'Schulübergreifende Schülercommunity ist vorab moderiert');

-- Zugriff auf Gruppen ---------------------------------------------------------------
select tests.authenticate_as('s71@students.invalid');
select is((select array_agg(kind order by kind) from my_groups()), '{class,school,students_global}',
  'Schüler:in sieht Klasse, Schule und schulübergreifende Gruppe');
select is((select count(*)::int from my_groups() where id = pg_temp.f('g_a2')), 0, 'Keine fremde Klassengruppe');
select is((select count(*)::int from community_groups where kind in ('teachers', 'parents')), 0,
  'Lehrkräfte- und Elterncommunity sind für Schüler:innen unsichtbar');
select throws_ok($$ select * from community_posts $$, '42501', null, 'Beiträge sind nicht direkt lesbar');

select tests.authenticate_as('lehrer7a@example.test');
select is((select array_agg(kind order by kind) from my_groups()), '{class,school,teachers}',
  'Lehrkraft sieht eigene Klasse, Schule und Lehrkräfte-Community');

select tests.authenticate_as('eltern7@example.test');
select is((select array_agg(kind order by kind) from my_groups()), '{parents}',
  'Eltern sehen nur die Elterncommunity (nicht die Klassengruppe des Kindes)');

select tests.authenticate_as('privat7@example.test');
select is((select count(*)::int from my_groups()), 0, 'Private Teilnehmer:innen haben (noch) keine Gruppe');

select tests.authenticate_as('s7d@students.invalid');
select is((select array_agg(id) from my_groups() where kind = 'students_global'), array[pg_temp.f('g_global_demo')],
  'Demo-Schüler:in sieht nur die Demo-Variante der übergreifenden Gruppe');

-- Regeln und Beiträge -------------------------------------------------------------------
select tests.authenticate_as('s71@students.invalid');
select throws_ok($$ select create_post(pg_temp.f('g_a1'), 'exchange', 'Hallo Klasse') $$,
  'RS428', null, 'Ohne bestätigte Community-Regeln kein Beitrag');
select lives_ok($$ select accept_community_rules() $$, 'Regeln bestätigen');
insert into f select 'p_named', (create_post(pg_temp.f('g_a1'), 'exchange', 'Hallo Klasse') ->> 'id')::uuid;
select is((select status from group_feed(pg_temp.f('g_a1')) where id = pg_temp.f('p_named')), 'published',
  'Beitrag in der Klassengruppe ist sofort sichtbar');
insert into f select 'p_anon', (create_post(pg_temp.f('g_a1'), 'question', 'Eine anonyme Frage', true,
  'Was hilft dir?', array['Pause', 'Musik', 'Reden'], 7) ->> 'id')::uuid;
select throws_ok($$ select create_post(pg_temp.f('g_a1'), 'unknown', 'x') $$, '22023', null, 'Nur bekannte Kategorien');
select throws_ok($$ select create_post(pg_temp.f('g_a2'), 'exchange', 'fremd') $$, '42501', null,
  'Kein Beitrag in fremder Klassengruppe');
select throws_ok($$ select create_post(pg_temp.f('g_a1'), 'exchange', 'x', false, 'Frage?', array['Nur eine'], 3) $$,
  '23514', null, 'Umfrage braucht 2–6 Antworten');

select tests.authenticate_as('s72@students.invalid');
select results_eq(
  $$ select author_id, author_name, is_mine from group_feed(pg_temp.f('g_a1')) where id = pg_temp.f('p_anon') $$,
  $$ values (null::uuid, null::text, false) $$,
  'Anonymer Beitrag zeigt anderen keine Urheberschaft');
select is((select author_kind from group_feed(pg_temp.f('g_a1')) where id = pg_temp.f('p_named')), 'student',
  'Namentlicher Beitrag zeigt die Kontoart');
select lives_ok($$ select accept_community_rules() $$, 'Zweite Person bestätigt die Regeln');
select lives_ok($$ select set_reaction(pg_temp.f('p_named'), 'heart') $$, 'Reaktion setzen');
select throws_ok($$ select set_reaction(pg_temp.f('p_named'), 'angry') $$, '22023', null, 'Nur wertschätzende Reaktionen');
select lives_ok($$ select vote_poll(pg_temp.f('p_anon'), 2) $$, 'Bei Umfrage abstimmen');
select throws_ok($$ select vote_poll(pg_temp.f('p_anon'), 5) $$, '22023', null, 'Nur vorhandene Antworten');
select is((select poll -> 'counts' from group_feed(pg_temp.f('g_a1')) where id = pg_temp.f('p_anon')), '[0, 1, 0]'::jsonb,
  'Umfrage zeigt nur Summen');
select lives_ok($$ select create_comment(pg_temp.f('p_named'), 'Hallo zurück') $$, 'Kommentieren');
select is((select reactions from group_feed(pg_temp.f('g_a1')) where id = pg_temp.f('p_named')), '{"heart": 1}'::jsonb,
  'Reaktionen nur als Summe');
select is((select comment_count from group_feed(pg_temp.f('g_a1')) where id = pg_temp.f('p_named')), 1::bigint,
  'Kommentaranzahl');
select is(toggle_save(pg_temp.f('p_named')), true, 'Beitrag merken');
select is((select count(*)::int from saved_posts()), 1, 'Merkliste');

select tests.authenticate_as('s73@students.invalid');
select is((select count(*)::int from group_feed(pg_temp.f('g_a1'))), 0, 'Fremde Klasse sieht keine Beiträge');
select throws_ok($$ select report_content('post', pg_temp.f('p_named'), 'spam') $$, '42501', null,
  'Nur sichtbare Inhalte können gemeldet werden');

-- Vorab-Moderation in der übergreifenden Gruppe -----------------------------------------
select tests.authenticate_as('s71@students.invalid');
insert into f select 'p_global', (create_post(pg_temp.f('g_global'), 'motivation', 'Hallo alle!') ->> 'id')::uuid;
select is((select status from group_feed(pg_temp.f('g_global')) where id = pg_temp.f('p_global')), 'pending',
  'Beitrag wartet auf Freigabe (eigene Sicht)');
select tests.authenticate_as('s74@students.invalid');
select is((select count(*)::int from group_feed(pg_temp.f('g_global'))), 0, 'Andere sehen nicht freigegebene Beiträge nicht');
select tests.authenticate_as('lehrer7a@example.test');
select throws_ok($$ select moderate_content('post', pg_temp.f('p_global'), 'approve') $$, '42501', null,
  'Lehrkräfte moderieren die übergreifende Gruppe nicht');
select tests.authenticate_as('mod7@example.test');
select is((select count(*)::int from moderation_queue() where id = pg_temp.f('p_global')), 1, 'Beitrag in der Freigabeliste');
select is((select count(*)::int from group_feed(pg_temp.f('g_a1'))), 0,
  'Globale Moderation liest Klassengruppen nicht automatisch');
select lives_ok($$ select moderate_content('post', pg_temp.f('p_global'), 'approve') $$, 'Moderation gibt frei');
select tests.authenticate_as('s74@students.invalid');
select is((select count(*)::int from group_feed(pg_temp.f('g_global'))), 1, 'Freigegebener Beitrag ist sichtbar');
select tests.authenticate_as('s71@students.invalid');
select is((select count(*)::int from my_notices() where kind = 'approved'), 1, 'Hinweis über die Freigabe');

-- Meldungen und Aufdecken ---------------------------------------------------------------
select tests.authenticate_as('s72@students.invalid');
insert into f select 'r_anon', report_content('post', pg_temp.f('p_anon'), 'bullying', 'Bitte prüfen');
select is(report_content('post', pg_temp.f('p_anon'), 'bullying'), pg_temp.f('r_anon'), 'Doppelte Meldung wird zusammengeführt');
select is((select count(*)::int from content_reports), 1, 'Eigene Meldung ist sichtbar');
select tests.authenticate_as('s71@students.invalid');
select throws_ok($$ select report_content('post', pg_temp.f('p_named'), 'spam') $$, '22023', null,
  'Eigene Inhalte können nicht gemeldet werden');
select is((select count(*)::int from content_reports), 0, 'Fremde Meldungen sind unsichtbar');

select tests.authenticate_as('lehrer7a@example.test');
select is((select count(*)::int from moderation_reports()), 1, 'Klassenlehrkraft sieht Meldungen der Klassengruppe');
select is((select author_name from moderation_reports()), null, 'Auch Moderation sieht bei anonymen Beiträgen keinen Namen');
select throws_ok($$ select * from reveal_author(pg_temp.f('r_anon'), 'Mobbingverdacht, Klärung nötig') $$,
  '42501', null, 'Lehrkräfte können die Urheberschaft nicht aufdecken');
select tests.authenticate_as('lehrer7b@example.test');
select is((select count(*)::int from moderation_reports()), 0, 'Andere Schule sieht die Meldung nicht');

select tests.authenticate_as('mod7@example.test');
select is((select count(*)::int from moderation_reports() where can_reveal), 1, 'Moderation sieht gemeldete Inhalte');
select throws_ok($$ select * from reveal_author(pg_temp.f('r_anon'), 'kurz') $$, '22023', null, 'Aufdecken nur mit Begründung');
select is((select user_id from reveal_author(pg_temp.f('r_anon'), 'Mobbingverdacht, Klärung mit Schule nötig')),
  pg_temp.u('s71@students.invalid'), 'Moderation deckt mit Begründung auf');
select lives_ok($$ select resolve_report(pg_temp.f('r_anon'), 'resolved', 'hide', 'Ausgeblendet') $$, 'Meldung erledigen + ausblenden');

select tests.clear_authentication();
select is((select count(*)::int from audit_logs where action = 'community.reveal_author'), 1, 'Aufdecken wird protokolliert');
select is((select status from community_posts where id = pg_temp.f('p_anon')), 'hidden', 'Beitrag ausgeblendet');

select tests.authenticate_as('s71@students.invalid');
select is((select array_agg(kind order by kind) from my_notices() where kind in ('author_revealed', 'hidden')),
  '{author_revealed,hidden}', 'Verfasser:in wird über Aufdecken und Ausblenden informiert');
select tests.authenticate_as('s72@students.invalid');
select is((select count(*)::int from group_feed(pg_temp.f('g_a1')) where id = pg_temp.f('p_anon')), 0,
  'Ausgeblendeter Beitrag ist nicht mehr sichtbar');
select is((select count(*)::int from my_notices() where kind = 'report_handled'), 1, 'Meldende Person erhält Rückmeldung');

-- Nachrichten -------------------------------------------------------------------------------
select tests.authenticate_as('s71@students.invalid');
select is((select count(*)::int from my_conversations() where kind = 'class'), 1, 'Klassenchat ist verfügbar');
select lives_ok($$ select send_message(pg_temp.f('c_a1'), 'Hallo 7a') $$, 'Nachricht im Klassenchat');
select is((select array_agg(relation) from message_contacts()), '{classmate}',
  'Kontakte: nur Mitschüler:innen, keine Lehrkräfte');
insert into f select 'dm_12', start_direct_conversation(pg_temp.u('s72@students.invalid'));
select lives_ok($$ select send_message(pg_temp.f('dm_12'), 'Hi!') $$, '1:1 innerhalb derselben Klasse');
select throws_ok($$ select start_direct_conversation(pg_temp.u('s73@students.invalid')) $$, '42501', null,
  'Kein 1:1 mit Schüler:innen anderer Klassen');
select throws_ok($$ select start_direct_conversation(pg_temp.u('lehrer7a@example.test')) $$, '42501', null,
  'Kein privates 1:1 zwischen Kind und Erwachsenen');

select tests.authenticate_as('s72@students.invalid');
select is((select unread from my_conversations() where id = pg_temp.f('dm_12')), 1::bigint, 'Ungelesen-Zähler');
select lives_ok($$ select mark_conversation_read(pg_temp.f('dm_12')) $$, 'Als gelesen markieren');
select is((select unread from my_conversations() where id = pg_temp.f('dm_12')), 0::bigint, 'Gelesen');

select tests.authenticate_as('s73@students.invalid');
select is((select count(*)::int from messages), 0, 'Fremde Nachrichten sind nicht lesbar (RLS)');
select throws_ok($$ select send_message(pg_temp.f('c_a1'), 'x') $$, 'RS428', null, 'Senden nur nach Regelbestätigung');

select tests.authenticate_as('lehrer7a@example.test');
select lives_ok($$ select accept_community_rules() $$, 'Lehrkraft bestätigt Regeln');
select throws_ok($$ select start_direct_conversation(pg_temp.u('s71@students.invalid')) $$, '42501', null,
  'Lehrkraft kann kein privates 1:1 mit Schüler:in beginnen');
select lives_ok($$ select start_direct_conversation(pg_temp.u('lehrer7a2@example.test')) $$, 'Lehrkräfte derselben Schule');
select throws_ok($$ select start_direct_conversation(pg_temp.u('lehrer7b@example.test')) $$, '42501', null,
  'Keine Lehrkraft fremder Schulen');
select throws_ok($$ select moderate_message((select id from messages where conversation_id = pg_temp.f('dm_12') limit 1), 'hide') $$,
  '42501', null, 'Lehrkraft liest/moderiert keine privaten Schülernachrichten ohne Meldung');
select lives_ok($$ select moderate_message((select id from messages where conversation_id = pg_temp.f('c_a1') limit 1), 'hide') $$,
  'Klassenlehrkraft kann Nachrichten im Klassenchat ausblenden');

select tests.authenticate_as('eltern7@example.test');
select lives_ok($$ select accept_community_rules() $$, 'Elternteil bestätigt Regeln');
select is((select array_agg(user_id) from message_contacts()), array[pg_temp.u('lehrer7a@example.test')],
  'Eltern sehen die Lehrkraft der Klasse ihres Kindes als Kontakt');
select lives_ok($$ select start_direct_conversation(pg_temp.u('lehrer7a@example.test')) $$, 'Eltern ↔ Lehrkraft des Kindes');
select throws_ok($$ select start_direct_conversation(pg_temp.u('s71@students.invalid')) $$, '42501', null,
  'Auch Eltern schreiben Kindern nicht privat über die App');
select tests.authenticate_as('eltern7x@example.test');
select is((select count(*)::int from message_contacts()), 0, 'Eltern ohne Verknüpfung haben keine Kontakte');

select tests.authenticate_as('s7d@students.invalid');
select accept_community_rules();
select throws_ok($$ select start_direct_conversation(pg_temp.u('s71@students.invalid')) $$, '42501', null,
  'Demo-Konten erreichen keine echten Konten');

-- Schulschalter
select tests.authenticate_as('lehrer7a@example.test');
select throws_ok($$ select set_school_communication(pg_temp.f('school_a'), true, true, false) $$, '42501', null,
  'Lehrkräfte ändern die Schulschalter nicht');
select tests.clear_authentication();
update schools set student_direct_messages_enabled = false where id = pg_temp.f('school_a');
select tests.authenticate_as('s71@students.invalid');
select throws_ok($$ select send_message(pg_temp.f('dm_12'), 'noch da?') $$, '42501', null,
  'Schüler-1:1 pro Schule abschaltbar');
select tests.clear_authentication();
update schools set messaging_enabled = false where id = pg_temp.f('school_a');
select tests.authenticate_as('s71@students.invalid');
select is((select count(*)::int from my_conversations() where kind = 'class'), 0, 'Nachrichten pro Schule abschaltbar');
select tests.clear_authentication();
update schools set messaging_enabled = true, student_direct_messages_enabled = true where id = pg_temp.f('school_a');

-- Blockieren --------------------------------------------------------------------------------
select tests.authenticate_as('privat7@example.test');
select throws_ok($$ select block_user(pg_temp.u('s71@students.invalid')) $$, '42501', null,
  'Blockieren nur bei gemeinsamem Raum (keine Personensuche)');
select tests.authenticate_as('s72@students.invalid');
select lives_ok($$ select block_user(pg_temp.u('s71@students.invalid')) $$, 'Mitschüler:in blockieren');
select is((select count(*)::int from group_feed(pg_temp.f('g_a1')) where id = pg_temp.f('p_named')), 0,
  'Namentliche Beiträge blockierter Personen sind ausgeblendet');
select tests.authenticate_as('s71@students.invalid');
select throws_ok($$ select send_message(pg_temp.f('dm_12'), 'hallo?') $$, '42501', null,
  'Blockierte Person kann keine 1:1-Nachricht mehr senden');

-- Einschränkungen und eigene Gruppen ---------------------------------------------------------
select tests.authenticate_as('lehrer7b@example.test');
select throws_ok($$ select restrict_user(pg_temp.u('s71@students.invalid'), 3, 'Wiederholte Beleidigungen') $$,
  '42501', null, 'Nur eigene Lehrkräfte oder Moderation schränken ein');
select tests.authenticate_as('lehrer7a@example.test');
select lives_ok($$ select restrict_user(pg_temp.u('s71@students.invalid'), 3, 'Wiederholte Beleidigungen') $$,
  'Klassenlehrkraft schränkt vorübergehend ein');
select throws_ok($$ select create_group(pg_temp.f('school_a'), 'custom', 'Projekt Garten', null, null, true,
  array[pg_temp.u('s73@students.invalid')]) $$, '42501', null, 'Eigene Gruppe nur mit eigenen Schüler:innen');
insert into f select 'g_custom', create_group(pg_temp.f('school_a'), 'custom', 'Projekt Garten', null, null, true,
  array[pg_temp.u('s72@students.invalid')]);
select tests.authenticate_as('s71@students.invalid');
select throws_ok($$ select create_post(pg_temp.f('g_a1'), 'exchange', 'Test') $$, 'RS423', null,
  'Eingeschränkte Person kann nicht posten');
select is((select count(*)::int from my_groups() where id = pg_temp.f('g_custom')), 0, 'Nicht-Mitglied sieht eigene Gruppe nicht');
select tests.authenticate_as('s72@students.invalid');
select is((select count(*)::int from my_groups() where id = pg_temp.f('g_custom')), 1, 'Mitglied sieht die Gruppe');
select throws_ok($$ select update_group(pg_temp.f('g_custom'), 'Neu', null, false, true, 'post') $$, '42501', null,
  'Schüler:innen verwalten keine Gruppen');

select * from finish();
rollback;
