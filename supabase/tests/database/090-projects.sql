-- Phase 7a: Projektbereich (Projekte, Mitglieder, Aufgaben, Punkte, Ergebnisse mit
-- stufenweiser Freigabe, Ideen, Partnerschulen mit Freigabe beider Schulen, Demo-Trennung).
begin;
select plan(85);

-- Aufbau (alle Namen fiktiv) -----------------------------------------------------
select tests.create_user('adminp_a@example.test');
select tests.create_user('adminp_b@example.test');
select tests.create_user('lehrerp_a@example.test');
select tests.grant_role(tests.user_id('lehrerp_a@example.test'), 'teacher');
select tests.create_user('lehrerp_a2@example.test');
select tests.grant_role(tests.user_id('lehrerp_a2@example.test'), 'teacher');
select tests.create_user('lehrerp_b@example.test');
select tests.grant_role(tests.user_id('lehrerp_b@example.test'), 'teacher');
select tests.create_user('lehrerp_d@example.test', null, null, true);
select tests.grant_role(tests.user_id('lehrerp_d@example.test'), 'teacher');
select tests.create_user('sp1@students.invalid', null, 'schueler.projekt.eins');
select tests.create_user('sp2@students.invalid', null, 'schueler.projekt.zwei');
select tests.create_user('sp3@students.invalid', null, 'schueler.projekt.drei');
select tests.create_user('sp4@students.invalid', null, 'schueler.projekt.vier');
select tests.create_user('sp5@students.invalid', null, 'schueler.projekt.fuenf');

create temp table f (k text primary key, id uuid);
grant select, insert, update on f to authenticated, service_role, anon;
insert into f values
  ('school_a', gen_random_uuid()), ('school_b', gen_random_uuid()), ('school_d', gen_random_uuid()),
  ('a1', gen_random_uuid()), ('a2', gen_random_uuid()), ('b1', gen_random_uuid()), ('d1', gen_random_uuid());
create function pg_temp.f(p text) returns uuid language sql stable as $$ select id from f where k = p $$;
create function pg_temp.u(p text) returns uuid language sql stable as $$ select tests.user_id(p) $$;

insert into schools (id, name) values (pg_temp.f('school_a'), 'Projektschule A'), (pg_temp.f('school_b'), 'Projektschule B');
insert into schools (id, name, is_demo) values (pg_temp.f('school_d'), 'Demo-Projektschule', true);
select tests.grant_role(pg_temp.u('adminp_a@example.test'), 'school_admin', pg_temp.f('school_a'));
select tests.grant_role(pg_temp.u('adminp_b@example.test'), 'school_admin', pg_temp.f('school_b'));
insert into school_memberships (school_id, user_id, member_role) values
  (pg_temp.f('school_a'), pg_temp.u('lehrerp_a@example.test'), 'teacher'),
  (pg_temp.f('school_a'), pg_temp.u('lehrerp_a2@example.test'), 'teacher'),
  (pg_temp.f('school_b'), pg_temp.u('lehrerp_b@example.test'), 'teacher'),
  (pg_temp.f('school_d'), pg_temp.u('lehrerp_d@example.test'), 'teacher');
insert into classes (id, school_id, name) values
  (pg_temp.f('a1'), pg_temp.f('school_a'), 'P1'), (pg_temp.f('a2'), pg_temp.f('school_a'), 'P2'),
  (pg_temp.f('b1'), pg_temp.f('school_b'), 'P3'), (pg_temp.f('d1'), pg_temp.f('school_d'), 'P4');
insert into class_teachers (class_id, teacher_id, is_owner) values
  (pg_temp.f('a1'), pg_temp.u('lehrerp_a@example.test'), true),
  (pg_temp.f('a2'), pg_temp.u('lehrerp_a2@example.test'), true),
  (pg_temp.f('b1'), pg_temp.u('lehrerp_b@example.test'), true),
  (pg_temp.f('d1'), pg_temp.u('lehrerp_d@example.test'), true);
insert into class_memberships (class_id, student_id, status) values
  (pg_temp.f('a1'), pg_temp.u('sp1@students.invalid'), 'active'),
  (pg_temp.f('a1'), pg_temp.u('sp2@students.invalid'), 'active'),
  (pg_temp.f('a2'), pg_temp.u('sp3@students.invalid'), 'active'),
  (pg_temp.f('b1'), pg_temp.u('sp4@students.invalid'), 'active');

-- Projekte anlegen ------------------------------------------------------------------
select tests.authenticate_as('sp1@students.invalid');
select throws_ok($$ select create_project(pg_temp.f('school_a'), pg_temp.f('a1'), 'Eigenes Projekt', null, null, 'joy', null, null, false) $$,
  '42501', null, 'Schüler:innen legen keine Projekte an');

select tests.authenticate_as('lehrerp_a2@example.test');
select throws_ok($$ select create_project(pg_temp.f('school_a'), pg_temp.f('a1'), 'Fremde Klasse', null, null, 'joy', null, null, true) $$,
  '42501', null, 'Projekt nur für Klassen, die die Lehrkraft unterrichtet');

select tests.authenticate_as('lehrerp_a@example.test');
insert into f select 'p1', create_project(pg_temp.f('school_a'), pg_temp.f('a1'), 'Garten der Wertschätzung',
  'Wir gestalten den Schulgarten.', 'Gemeinsam etwas schaffen', 'sustainability', current_date, current_date + 30, true);
select ok(pg_temp.f('p1') is not null, 'Lehrkraft legt Klassenprojekt an');
select is((select count(*)::int from project_member_candidates(pg_temp.f('p1')) where user_id = pg_temp.u('sp3@students.invalid')), 0,
  'Kandidat:innen nur aus eigenen Klassen');
select throws_ok($$ select add_project_members(pg_temp.f('p1'), array[pg_temp.u('sp3@students.invalid')]) $$,
  '42501', null, 'Fremde Schüler:innen können nicht hinzugefügt werden');
select throws_ok($$ select add_project_members(pg_temp.f('p1'), array[pg_temp.u('sp4@students.invalid')]) $$,
  '42501', null, 'Schüler:innen anderer Schulen können nicht hinzugefügt werden');
select is(add_project_members(pg_temp.f('p1'), array[pg_temp.u('lehrerp_a2@example.test')], 'lead'), 1,
  'Kollegin derselben Schule als Projektlehrkraft');
select throws_ok($$ select add_project_members(pg_temp.f('p1'), array[pg_temp.u('sp1@students.invalid')], 'lead') $$,
  '42501', null, 'Schüler:innen werden nie Projektleitung');

-- Nachträglich in die Klasse aufgenommene Person ist nicht automatisch Mitglied
insert into f select 's5', pg_temp.u('sp5@students.invalid');
select tests.clear_authentication();
insert into class_memberships (class_id, student_id, status)
  values (pg_temp.f('a1'), pg_temp.u('sp5@students.invalid'), 'active');

select tests.authenticate_as('sp1@students.invalid');
select is((select role from my_projects() where id = pg_temp.f('p1')), 'member', 'Klasse wurde als Mitglieder übernommen');
select is((project_detail(pg_temp.f('p1')) ->> 'isOwnerLead')::boolean, false, 'Schüler:in ist keine Projektleitung');
select is(jsonb_array_length(project_detail(pg_temp.f('p1')) -> 'members'), 4, 'Mitgliederliste: 2 Lehrkräfte, 2 Schüler:innen');
select throws_ok($$ select * from projects $$, '42501', null, 'Projekte sind nicht direkt lesbar');
select throws_ok($$ select * from project_members $$, '42501', null, 'Mitglieder sind nicht direkt lesbar');
select throws_ok($$ select save_milestone(pg_temp.f('p1'), null, 'Beet vorbereiten', null) $$,
  '42501', null, 'Meilensteine nur durch Projektlehrkräfte');
select throws_ok($$ select save_project_material(pg_temp.f('p1'), null, 'Link', 'https://example.org', null) $$,
  '42501', null, 'Materialien nur durch Projektlehrkräfte');
select throws_ok($$ select add_project_comment(pg_temp.f('p1'), null, 'Neuigkeit', true) $$,
  '42501', null, 'Projektupdates nur durch Projektlehrkräfte');
select throws_ok($$ select delete_project(pg_temp.f('p1'), 'Garten der Wertschätzung') $$,
  '42501', null, 'Schüler:in kann das Projekt nicht löschen');

select tests.authenticate_as('sp3@students.invalid');
select is(project_detail(pg_temp.f('p1')), null, 'Nicht-Mitglied sieht das Projekt nicht');
select is((select count(*)::int from project_comments(pg_temp.f('p1'))), 0, 'Nicht-Mitglied sieht keine Kommentare');
select throws_ok($$ select save_project_task(pg_temp.f('p1'), null, 'Fremd', null, null, null, null, null) $$,
  '42501', null, 'Nicht-Mitglied legt keine Aufgaben an');

select tests.authenticate_as('sp5@students.invalid');
select is(project_detail(pg_temp.f('p1')), null, 'Später aufgenommene Schüler:in ist kein Mitglied');

-- Meilensteine, Aufgaben, Punkte ----------------------------------------------------
select tests.authenticate_as('lehrerp_a@example.test');
insert into f select 'm1', save_milestone(pg_temp.f('p1'), null, 'Beet vorbereiten', current_date + 7);
insert into f select 'team1', save_project_team(pg_temp.f('p1'), null, 'Pflanzteam');
select lives_ok($$ select set_member_team(pg_temp.f('p1'), pg_temp.u('sp1@students.invalid'), pg_temp.f('team1')) $$,
  'Projektlehrkraft ordnet Projektgruppen zu');
select throws_ok($$ select save_project_material(pg_temp.f('p1'), null, 'Unsicher', 'http://example.org', null) $$,
  '23514', null, 'Material-Links nur mit https');
select lives_ok($$ select save_project_material(pg_temp.f('p1'), null, 'Pflanzplan', null, 'Tomaten links, Kräuter rechts') $$,
  'Textmaterial wird gespeichert');

select tests.authenticate_as('sp1@students.invalid');
insert into f select 't1', save_project_task(pg_temp.f('p1'), null, 'Erde besorgen', null, pg_temp.f('team1'),
  pg_temp.u('sp1@students.invalid'), pg_temp.f('m1'), current_date + 3);
select ok(pg_temp.f('t1') is not null, 'Mitglied legt eine Aufgabe an');
select throws_ok($$ select save_project_task(pg_temp.f('p1'), null, 'Fremd zugewiesen', null, null,
  pg_temp.u('sp3@students.invalid'), null, null) $$, '42501', null, 'Zuweisung nur an Projektmitglieder');

select tests.authenticate_as('sp2@students.invalid');
select throws_ok($$ select set_task_status(pg_temp.f('t1'), 'done') $$, '42501', null,
  'Fremde zugewiesene Aufgabe kann nicht abgehakt werden');
select throws_ok($$ select delete_project_task(pg_temp.f('t1')) $$, '42501', null, 'Fremde Aufgabe kann nicht gelöscht werden');

select tests.authenticate_as('sp1@students.invalid');
select lives_ok($$ select set_task_status(pg_temp.f('t1'), 'done') $$, 'Zugewiesene Person erledigt die Aufgabe');
select is((my_achievements() ->> 'points')::int, 10, 'Punkte für eine erledigte Projektaufgabe');
select lives_ok($$ select set_task_status(pg_temp.f('t1'), 'todo') $$, 'Aufgabe kann wieder geöffnet werden');
select is((my_achievements() ->> 'points')::int, 10, 'Wieder öffnen zieht keine Punkte ab');
select lives_ok($$ select set_task_status(pg_temp.f('t1'), 'done') $$, 'Erneut erledigt');
select is((my_achievements() -> 'counts' ->> 'project_tasks')::int, 1, 'Eine Aufgabe zählt nur einmal');

select tests.authenticate_as('lehrerp_a@example.test');
select is((my_achievements() ->> 'points')::int, 0, 'Lehrkräfte erhalten keine Punkte für Aufgaben anderer');

-- Austausch ----------------------------------------------------------------------
select tests.authenticate_as('sp1@students.invalid');
select is(add_project_comment(pg_temp.f('p1'), pg_temp.f('t1'), 'Erde ist da!', false) ->> 'status', 'published',
  'Kommentar im schulinternen Projekt sofort sichtbar');

-- Ergebnisse und Freigabe ------------------------------------------------------------
insert into f select 'r1', save_project_result(pg_temp.f('p1'), null, 'presentation', 'Unser Garten', 'Kurzfassung',
  '[{"heading": "Start", "body": "So sah es aus."}]'::jsonb, pg_temp.f('team1'));
select ok(pg_temp.f('r1') is not null, 'Mitglied legt eine Präsentation an');
select throws_ok($$ select save_project_result(pg_temp.f('p1'), null, 'result', 'Kaputt', null, '[{"x": 1}]'::jsonb, null) $$,
  '23514', null, 'Ungültige Abschnitte werden abgelehnt');
select throws_ok($$ select share_project_result(pg_temp.f('r1'), 'school') $$, '42501', null,
  'Nur Projektlehrkräfte geben Ergebnisse frei');

select tests.authenticate_as('lehrerp_a@example.test');
select throws_ok($$ select share_project_result(pg_temp.f('r1'), 'class') $$, '22023', null,
  'Entwürfe können nicht freigegeben werden');

select tests.authenticate_as('sp1@students.invalid');
select lives_ok($$ select set_result_status(pg_temp.f('r1'), 'final') $$, 'Mitglied markiert Ergebnis als fertig');

select tests.authenticate_as('sp5@students.invalid');
select is(result_detail(pg_temp.f('r1')), null, 'Vor der Freigabe nur für Mitglieder sichtbar');

select tests.authenticate_as('lehrerp_a@example.test');
select lives_ok($$ select share_project_result(pg_temp.f('r1'), 'class') $$, 'Lehrkraft gibt für die Klasse frei');

select tests.authenticate_as('sp5@students.invalid');
select is(result_detail(pg_temp.f('r1')) ->> 'title', 'Unser Garten', 'Klasse sieht das freigegebene Ergebnis');
select is((select count(*)::int from shared_results()), 1, 'Freigegebenes Ergebnis erscheint in der Übersicht');
select ok(result_detail(pg_temp.f('r1'))::text !~ 'schueler', 'Freigegebene Ergebnisse enthalten keine Personennamen');

select tests.authenticate_as('sp3@students.invalid');
select is(result_detail(pg_temp.f('r1')), null, 'Andere Klasse sieht ein Klassen-Ergebnis nicht');

select tests.authenticate_as('sp1@students.invalid');
select lives_ok($$ select save_project_result(pg_temp.f('p1'), pg_temp.f('r1'), 'presentation', 'Unser Garten 2', null,
  '[]'::jsonb, pg_temp.f('team1')) $$, 'Mitglied bearbeitet das Ergebnis');

select tests.authenticate_as('sp5@students.invalid');
select is(result_detail(pg_temp.f('r1')), null, 'Bearbeitung durch Lernende nimmt die Freigabe zurück');

select tests.authenticate_as('sp1@students.invalid');
select set_result_status(pg_temp.f('r1'), 'final');
select tests.authenticate_as('lehrerp_a@example.test');
select share_project_result(pg_temp.f('r1'), 'school');
select tests.authenticate_as('sp3@students.invalid');
select ok(result_detail(pg_temp.f('r1')) is not null, 'Schulweite Freigabe: andere Klasse derselben Schule sieht es');
select tests.authenticate_as('sp4@students.invalid');
select is(result_detail(pg_temp.f('r1')), null, 'Andere Schule sieht schulweite Ergebnisse nicht');

-- Projektideen ----------------------------------------------------------------------
select tests.authenticate_as('sp3@students.invalid');
select throws_ok($$ select submit_project_idea(pg_temp.f('a1'), 'Fremde Klasse', null) $$, '42501', null,
  'Ideen nur für die eigene Klasse');
insert into f select 'idea1', submit_project_idea(pg_temp.f('a2'), 'Generationen-Café', 'Mit dem Seniorenheim');

select tests.authenticate_as('lehrerp_a@example.test');
select is((select count(*)::int from class_project_ideas()), 0, 'Lehrkraft sieht keine Ideen fremder Klassen');

select tests.authenticate_as('lehrerp_a2@example.test');
select is((select count(*)::int from class_project_ideas() where status = 'open'), 1, 'Klassenlehrkraft sieht die Idee');
insert into f select 'p2', decide_project_idea(pg_temp.f('idea1'), true, 'Tolle Idee!');

select tests.authenticate_as('sp3@students.invalid');
select is((select status from my_project_ideas() where id = pg_temp.f('idea1')), 'accepted', 'Idee ist angenommen');
select is((select role from my_projects() where id = pg_temp.f('p2')), 'member', 'Ideengeber:in ist Mitglied des neuen Projekts');

-- Partnerschulen ------------------------------------------------------------------
select tests.authenticate_as('lehrerp_a@example.test');
select is((select count(*)::int from partner_school_options(pg_temp.f('p1')) where id = pg_temp.f('school_d')), 0,
  'Demo-Schulen sind als Partner nicht wählbar');
select throws_ok($$ select invite_partner_school(pg_temp.f('p1'), pg_temp.f('school_d')) $$, '42501', null,
  'Einladung an Demo-Schule wird abgelehnt');
insert into f select 'ps1', invite_partner_school(pg_temp.f('p1'), pg_temp.f('school_b'));
select is((select count(*)::int from pending_project_partnerships()), 0, 'Lehrkraft kann Partnerschaften nicht freigeben');

select tests.authenticate_as('lehrerp_b@example.test');
select is(project_detail(pg_temp.f('p1')), null, 'Vor beiden Freigaben kein Zugriff der Partnerschule');

select tests.authenticate_as('adminp_b@example.test');
select is((select side from pending_project_partnerships()), 'partner', 'Admin der Partnerschule sieht die Anfrage');
select throws_ok($$ select decide_project_partnership(pg_temp.f('ps1'), 'owner', true) $$, '42501', null,
  'Partnerschule kann nicht für die Trägerschule zustimmen');
select throws_ok($$ select decide_project_partnership(pg_temp.f('ps1'), 'partner', true, null) $$, '22023', null,
  'Zustimmung nur mit benannter Lehrkraft');
select is(decide_project_partnership(pg_temp.f('ps1'), 'partner', true, pg_temp.u('lehrerp_b@example.test')), 'pending',
  'Nach einer Zustimmung noch nicht aktiv');

select tests.authenticate_as('adminp_a@example.test');
select is(decide_project_partnership(pg_temp.f('ps1'), 'owner', true), 'active', 'Nach Zustimmung beider Schulen aktiv');

select tests.authenticate_as('lehrerp_b@example.test');
select is(project_detail(pg_temp.f('p1')) ->> 'role', 'lead', 'Benannte Lehrkraft der Partnerschule leitet mit');
select is((select count(*)::int from project_member_candidates(pg_temp.f('p1'))
            where user_id in (pg_temp.u('sp5@students.invalid'), pg_temp.u('sp3@students.invalid'))), 0,
  'Partner-Lehrkraft sieht keine Schüler:innen der Trägerschule als Kandidat:innen');
select is(add_project_members(pg_temp.f('p1'), array[pg_temp.u('sp4@students.invalid')]), 1,
  'Partner-Lehrkraft fügt eigene Schüler:in hinzu');
select throws_ok($$ select remove_project_member(pg_temp.f('p1'), pg_temp.u('sp1@students.invalid')) $$, '42501', null,
  'Mitglieder der anderen Schule können nicht entfernt werden');
select throws_ok($$ select set_project_status(pg_temp.f('p1'), 'archived') $$, '42501', null,
  'Status nur durch die Trägerschule');

select tests.authenticate_as('sp4@students.invalid');
select is(add_project_comment(pg_temp.f('p1'), null, 'Hallo aus Schule B', false) ->> 'status', 'pending',
  'Schulübergreifend: Kommentare von Schüler:innen vorab moderiert');
select tests.authenticate_as('sp1@students.invalid');
select is((select count(*)::int from project_comments(pg_temp.f('p1')) where body = 'Hallo aus Schule B'), 0,
  'Unmoderierter Kommentar ist für andere unsichtbar');
select tests.authenticate_as('lehrerp_a@example.test');
select lives_ok($$ select moderate_project_comment((select id from project_comments(pg_temp.f('p1'))
  where body = 'Hallo aus Schule B'), 'approve') $$, 'Projektlehrkraft gibt frei');
select tests.authenticate_as('sp1@students.invalid');
select is((select author_school from project_comments(pg_temp.f('p1')) where body = 'Hallo aus Schule B'), 'Projektschule B',
  'Nach Freigabe sichtbar mit Schule');

select tests.authenticate_as('adminp_a@example.test');
select lives_ok($$ select end_project_partnership(pg_temp.f('ps1')) $$, 'Schuladministration beendet die Partnerschaft');
select tests.authenticate_as('sp4@students.invalid');
select is(project_detail(pg_temp.f('p1')), null, 'Nach Ende kein Zugriff der Partnerschule');

-- Abschluss, Punkte, Löschen ----------------------------------------------------------
select tests.authenticate_as('lehrerp_a@example.test');
select lives_ok($$ select set_project_status(pg_temp.f('p1'), 'completed') $$, 'Projekt abgeschlossen');
select tests.authenticate_as('sp1@students.invalid');
select is((my_achievements() ->> 'points')::int, 30, 'Einmalige Punkte für das abgeschlossene Projekt');
select throws_ok($$ select save_project_task(pg_temp.f('p1'), null, 'Nachzügler', null, null, null, null, null) $$,
  '42501', null, 'Abgeschlossene Projekte nehmen keine Aufgaben von Lernenden an');

select tests.authenticate_as('lehrerp_a@example.test');
select throws_ok($$ select delete_project(pg_temp.f('p1'), 'Falscher Titel') $$, '22023', null,
  'Löschen nur mit Titelbestätigung');
select lives_ok($$ select delete_project(pg_temp.f('p1'), 'Garten der Wertschätzung') $$, 'Projekt gelöscht');
select tests.authenticate_as('sp1@students.invalid');
select is((my_achievements() ->> 'points')::int, 30, 'Löschen nimmt keine Punkte weg');

-- Demo-Trennung und anon ---------------------------------------------------------------
select tests.authenticate_as('lehrerp_d@example.test');
insert into f select 'pd', create_project(pg_temp.f('school_d'), pg_temp.f('d1'), 'Demo-Projekt', null, null, 'joy', null, null, false);
select is((project_detail(pg_temp.f('pd')) ->> 'isDemo')::boolean, true, 'Projekte von Demo-Schulen sind Demo');
select is((select count(*)::int from partner_school_options(pg_temp.f('pd'))
            where id in (pg_temp.f('school_a'), pg_temp.f('school_b'))), 0, 'Demo-Projekte sehen keine echten Schulen');

select tests.authenticate_as_anon();
select throws_ok($$ select * from my_projects() $$, '42501', null, 'anon hat keinen Zugriff');

select * from finish();
rollback;
