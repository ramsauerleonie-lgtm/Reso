-- Phase 9a: Umfragen (anonym ab 5/Freitext ab 10), Feedback ohne Namen, Veranstaltungen mit Zielgruppen.
begin;
select plan(67);

-- Aufbau (alle Namen fiktiv) -----------------------------------------------------
select tests.create_user('lehrer9a@example.test');
select tests.grant_role(tests.user_id('lehrer9a@example.test'), 'teacher');
select tests.create_user('fremd9a@example.test');
select tests.grant_role(tests.user_id('fremd9a@example.test'), 'teacher');
select tests.create_user('schuladmin9a@example.test');
select tests.create_user('redaktion9a@example.test');
select tests.grant_role(tests.user_id('redaktion9a@example.test'), 'content_manager');
select tests.create_user('support9a@example.test');
select tests.grant_role(tests.user_id('support9a@example.test'), 'support');
select tests.create_user('eltern9a@example.test', 'parent');
select tests.create_user('eltern9b@example.test', 'parent');
select tests.create_user('privat9a@example.test', 'private_participant');
select tests.create_user('demo9a@example.test', 'parent', null, true);
select tests.create_user('k9a_' || i || '@students.invalid', null, 'kind.neun.' || i) from generate_series(1, 11) i;

create temp table f (k text primary key, id uuid);
grant select, insert, update on f to authenticated, service_role, anon;
insert into f values ('school', gen_random_uuid()), ('school2', gen_random_uuid()), ('class', gen_random_uuid()),
  ('class2', gen_random_uuid());
create function pg_temp.f(p text) returns uuid language sql stable as $$ select id from f where k = p $$;
create function pg_temp.u(p text) returns uuid language sql stable as $$ select tests.user_id(p) $$;

insert into schools (id, name) values (pg_temp.f('school'), 'Umfrageschule Neun'), (pg_temp.f('school2'), 'Andere Schule');
select tests.grant_role(pg_temp.u('schuladmin9a@example.test'), 'school_admin', pg_temp.f('school'));
insert into school_memberships (school_id, user_id, member_role) values
  (pg_temp.f('school'), pg_temp.u('lehrer9a@example.test'), 'teacher'),
  (pg_temp.f('school2'), pg_temp.u('fremd9a@example.test'), 'teacher');
insert into classes (id, school_id, name, created_by) values
  (pg_temp.f('class'), pg_temp.f('school'), '9a', pg_temp.u('lehrer9a@example.test')),
  (pg_temp.f('class2'), pg_temp.f('school2'), '9x', pg_temp.u('fremd9a@example.test'));
insert into class_teachers (class_id, teacher_id, is_owner) values
  (pg_temp.f('class'), pg_temp.u('lehrer9a@example.test'), true),
  (pg_temp.f('class2'), pg_temp.u('fremd9a@example.test'), true);
insert into class_memberships (class_id, student_id, status)
  select pg_temp.f('class'), pg_temp.u('k9a_' || i || '@students.invalid'), 'active' from generate_series(1, 10) i;
insert into class_memberships (class_id, student_id, status)
  values (pg_temp.f('class2'), pg_temp.u('k9a_11@students.invalid'), 'active');
insert into parent_student_links (parent_id, student_id)
  values (pg_temp.u('eltern9a@example.test'), pg_temp.u('k9a_1@students.invalid'));

-- Umfragen: Anlegen und Rechte --------------------------------------------------------
select tests.authenticate_as('lehrer9a@example.test');
select throws_ok($$ select save_survey(null, 'school', pg_temp.f('school'), null, array['student'], true, 'x', null,
  null, null, 'none', '[{"kind":"free_text","prompt":"?"}]') $$, '42501', null, 'Lehrkräfte nur für eigene Klassen');
select throws_ok($$ select save_survey(null, 'class', null, pg_temp.f('class2'), array['student'], true, 'x', null,
  null, null, 'none', '[{"kind":"free_text","prompt":"?"}]') $$, '42501', null, 'Keine fremde Klasse');
select throws_ok($$ select save_survey(null, 'class', null, pg_temp.f('class'), array['student'], false, 'x', null,
  null, null, 'none', '[{"kind":"free_text","prompt":"?"}]') $$, '22023', null, 'Schüler:innen nur anonym');
select throws_ok($$ select save_survey(null, 'class', null, pg_temp.f('class'), array['teacher'], true, 'x', null,
  null, null, 'none', '[{"kind":"free_text","prompt":"?"}]') $$, '22023', null, 'Klassenumfrage nur Schüler:innen/Eltern');
select throws_ok($$ select save_survey(null, 'class', null, pg_temp.f('class'), array['student'], true, 'x', null,
  null, null, 'none', '[{"kind":"single_choice","prompt":"?","options":[{"id":"a","label":"A"}]}]') $$, '22023', null,
  'Auswahl braucht mind. 2 Optionen');
insert into f select 'survey', save_survey(null, 'class', null, pg_temp.f('class'), array['student'], true,
  '[TEST] Wie geht es dir mit dem Modul?', null, null, null, 'none',
  '[{"kind":"single_choice","prompt":"Tempo","options":[{"id":"slow","label":"Langsam"},{"id":"ok","label":"Passt"}]},
    {"kind":"scale","prompt":"Interesse","scale_min":1,"scale_max":5},
    {"kind":"free_text","prompt":"Was wünschst du dir?","required":false}]');
select is((select count(*)::int from managed_surveys()), 1, 'Eigene Umfrage verwaltbar');
select throws_ok($$ select count(*) from surveys $$, '42501', null, 'Kein direkter Tabellenzugriff');

select tests.authenticate_as('k9a_1@students.invalid');
select is((select count(*)::int from my_surveys()), 0, 'Entwurf unsichtbar');
select throws_ok($$ select survey_form(pg_temp.f('survey')) $$, '42501', null, 'Entwurf nicht abrufbar');

select tests.authenticate_as('lehrer9a@example.test');
select lives_ok($$ select set_survey_status(pg_temp.f('survey'), 'published') $$, 'Veröffentlichen');

select tests.authenticate_as('k9a_11@students.invalid');
select is((select count(*)::int from my_surveys()), 0, 'Andere Klasse sieht die Umfrage nicht');
select throws_ok($$ select submit_survey(pg_temp.f('survey'), '{}') $$, '42501', null, 'Andere Klasse kann nicht antworten');

select tests.authenticate_as('eltern9a@example.test');
select is((select count(*)::int from my_surveys()), 0, 'Eltern nicht in der Zielgruppe');

select tests.authenticate_as('fremd9a@example.test');
select throws_ok($$ select survey_results(pg_temp.f('survey')) $$, '42501', null, 'Fremde Lehrkraft ohne Auswertung');

-- Antworten ------------------------------------------------------------------------------
select tests.authenticate_as('k9a_1@students.invalid');
select is((select count(*)::int from my_surveys()), 1, 'Klasse sieht die Umfrage');
select tests.clear_authentication();
insert into f select 'q' || position, id from survey_questions where survey_id = pg_temp.f('survey');
create function pg_temp.answers(p_choice text, p_scale int, p_text text) returns jsonb language sql stable as $$
  select jsonb_build_object(
    pg_temp.f('q1')::text, jsonb_build_object('choices', jsonb_build_array(p_choice)),
    pg_temp.f('q2')::text, jsonb_build_object('scale', p_scale),
    pg_temp.f('q3')::text, jsonb_build_object('text', p_text))
$$;
select tests.authenticate_as('k9a_1@students.invalid');
select throws_ok($$ select submit_survey(pg_temp.f('survey'), pg_temp.answers('nope', 3, null)) $$, '22023', null,
  'Unbekannte Option abgelehnt');
select throws_ok($$ select submit_survey(pg_temp.f('survey'), pg_temp.answers('ok', 9, null)) $$, '22023', null,
  'Skala außerhalb abgelehnt');
select lives_ok($$ select submit_survey(pg_temp.f('survey'), pg_temp.answers('ok', 4, '[TEST] Mehr Pausen')) $$,
  'Antwort abgeben');
select throws_ok($$ select submit_survey(pg_temp.f('survey'), pg_temp.answers('ok', 4, null)) $$, 'RS410', null,
  'Nur einmal je Runde');
select is((select answered from my_surveys() where id = pg_temp.f('survey')), true, 'Als beantwortet markiert');
select tests.clear_authentication();
select is((select count(*)::int from survey_responses where survey_id = pg_temp.f('survey') and respondent_id is not null),
  0, 'Anonyme Antworten ohne Person');
select is((select count(*)::int from survey_responses where survey_id = pg_temp.f('survey') and submitted_on is not null),
  0, 'Anonyme Antworten ohne Datum');

select tests.authenticate_as('lehrer9a@example.test');
select is((survey_results(pg_temp.f('survey')) ->> 'hidden')::boolean, true, 'Unter 5 Antworten verborgen');
select is(jsonb_array_length(survey_results(pg_temp.f('survey')) -> 'questions'), 0, 'Keine Zahlen unter 5');
select throws_ok($$ select * from survey_export(pg_temp.f('survey'), '2000-01-01') $$, '42501', null,
  'Kein Rohexport anonymer Umfragen');
select throws_ok($$ select save_survey(pg_temp.f('survey'), 'class', null, pg_temp.f('class'), array['student'], true,
  '[TEST] neu', null, null, null, 'none', '[{"kind":"free_text","prompt":"?"}]') $$, 'RS424', null,
  'Fragen fest nach erster Antwort');
select lives_ok($$ select save_survey(pg_temp.f('survey'), 'class', null, pg_temp.f('class'), array['student'], true,
  '[TEST] Wie geht es dir mit dem Modul? (neu)', null, null, null, 'none', null) $$, 'Titel bleibt änderbar');

do $$
begin
  for i in 2..5 loop
    perform tests.authenticate_as('k9a_' || i || '@students.invalid');
    perform submit_survey(pg_temp.f('survey'), pg_temp.answers('slow', i, '[TEST] Text ' || i));
  end loop;
end;
$$;
select tests.authenticate_as('lehrer9a@example.test');
select is((survey_results(pg_temp.f('survey')) ->> 'hidden')::boolean, false, 'Ab 5 Antworten sichtbar');
select is((survey_results(pg_temp.f('survey')) ->> 'text_hidden')::boolean, true, 'Freitext erst ab 10');
select is((survey_results(pg_temp.f('survey')) -> 'questions' -> 0 -> 'counts' ->> 'slow')::int, 4, 'Zählung');
select is((survey_results(pg_temp.f('survey')) -> 'questions' -> 1 ->> 'average')::numeric, 3.6, 'Mittelwert Skala');
select is(survey_results(pg_temp.f('survey')) -> 'questions' -> 2 -> 'texts', 'null'::jsonb, 'Keine Texte unter 10');

do $$
begin
  for i in 6..10 loop
    perform tests.authenticate_as('k9a_' || i || '@students.invalid');
    perform submit_survey(pg_temp.f('survey'), pg_temp.answers('ok', 3, '[TEST] Text ' || i));
  end loop;
end;
$$;
select tests.authenticate_as('lehrer9a@example.test');
select is(jsonb_array_length(survey_results(pg_temp.f('survey')) -> 'questions' -> 2 -> 'texts'), 10, 'Texte ab 10');
select ok(position('"name": null' in (survey_results(pg_temp.f('survey')) -> 'questions' -> 2 -> 'texts')::text) > 0,
  'Anonyme Texte ohne Namen');

select tests.authenticate_as('schuladmin9a@example.test');
select is((select count(*)::int from managed_surveys()), 1, 'Schuladministration sieht Klassenumfragen ihrer Schule');
select tests.authenticate_as('support9a@example.test');
select is((select count(*)::int from managed_surveys()), 0, 'Support ohne Umfragen');

-- Namentliche Umfrage nur für Erwachsene ----------------------------------------------------
select tests.authenticate_as('redaktion9a@example.test');
select throws_ok($$ select save_survey(null, 'global', null, null, array['student', 'parent'], false, 'x', null,
  null, null, 'none', '[{"kind":"free_text","prompt":"?"}]') $$, '22023', null, 'Namentlich nie mit Schüler:innen');
insert into f select 'named', save_survey(null, 'global', null, null, array['parent', 'private_participant'], false,
  '[TEST] Elternabend-Wunschtermin', null, null, null, 'none',
  '[{"kind":"single_choice","prompt":"Termin","options":[{"id":"mo","label":"Montag"},{"id":"di","label":"Dienstag"}]}]');
select lives_ok($$ select set_survey_status(pg_temp.f('named'), 'published') $$, 'Veröffentlichen');

select tests.authenticate_as('eltern9b@example.test');
select is((select count(*)::int from my_surveys()), 1, 'Eltern erhalten globale Umfrage');
select tests.clear_authentication();
insert into f select 'q_named', id from survey_questions where survey_id = pg_temp.f('named');
select tests.authenticate_as('eltern9b@example.test');
select lives_ok($$ select submit_survey(pg_temp.f('named'),
  jsonb_build_object(pg_temp.f('q_named')::text, jsonb_build_object('choices', jsonb_build_array('di')))) $$,
  'Namentliche Antwort');
select tests.authenticate_as('demo9a@example.test');
select is((select count(*)::int from my_surveys()), 0, 'Demo sieht keine echten Umfragen');
select tests.authenticate_as('redaktion9a@example.test');
select is((select count(*)::int from survey_export(pg_temp.f('named'), '2000-01-01')), 1, 'Export namentlich');
select is((select answer from survey_export(pg_temp.f('named'), '2000-01-01')), 'Dienstag', 'Export mit Antworttext');
select lives_ok($$ select delete_survey(pg_temp.f('named')) $$, 'Löschen');
select tests.clear_authentication();
select is((select count(*)::int from survey_participations where survey_id = pg_temp.f('named')), 0,
  'Löschen entfernt Teilnahmen');

-- Feedback ---------------------------------------------------------------------------------
select tests.authenticate_as('k9a_1@students.invalid');
select throws_ok($$ select submit_feedback('app', null, 'feedback', null, '  ') $$, '22023', null, 'Leeres Feedback');
select throws_ok($$ select submit_feedback('content', gen_random_uuid(), 'feedback', 4, null) $$, '42501', null,
  'Nur sichtbare Inhalte');
select lives_ok($$ select submit_feedback('app', null, 'suggestion', 5, '[TEST] Dunkler Modus ist toll') $$, 'Feedback');
select throws_ok($$ select * from feedback_inbox() $$, '42501', null, 'Postfach nur mit feedback.read');
select tests.clear_authentication();
select is((select author_role from feedback order by created_on desc limit 1), 'student', 'Nur die Rolle gespeichert');
select ok(not exists (select 1 from information_schema.columns where table_name = 'feedback'
  and column_name in ('user_id', 'author_id', 'created_by')), 'Feedback ohne Personenbezug');
select tests.authenticate_as('redaktion9a@example.test');
select is((select count(*)::int from feedback_inbox() where author_role = 'student'), 1, 'Redaktion liest Feedback');
select lives_ok($$ select set_feedback_status((select id from feedback_inbox() limit 1), 'done') $$, 'Erledigt');

-- Veranstaltungen ------------------------------------------------------------------------------
select tests.authenticate_as('lehrer9a@example.test');
select throws_ok($$ select save_event(null, 'class', null, pg_temp.f('class'), array['student'], 'workshop', 'x', null,
  null, 'http://unsicher.example', now() + interval '2 days', now() + interval '2 days 1 hour', 'open', null, null) $$,
  '22023', null, 'Meeting-Link nur https');
insert into f select 'event', save_event(null, 'class', null, pg_temp.f('class'), array['student', 'parent'],
  'school_of_joy', '[TEST] Projekttag', null, 'Aula', 'https://meet.example.test/raum', now() + interval '2 days',
  now() + interval '2 days 2 hours', 'open', 2, null);
select lives_ok($$ select set_event_status(pg_temp.f('event'), 'published') $$, 'Veröffentlichen');

select tests.authenticate_as('k9a_11@students.invalid');
select throws_ok($$ select event_detail(pg_temp.f('event')) $$, '42501', null, 'Andere Klasse sieht den Termin nicht');

select tests.authenticate_as('k9a_1@students.invalid');
select is(event_detail(pg_temp.f('event')) ->> 'meeting_url', null, 'Link erst nach Anmeldung');
select lives_ok($$ select register_event(pg_temp.f('event'), 60) $$, 'Anmelden');
select is(event_detail(pg_temp.f('event')) ->> 'meeting_url', 'https://meet.example.test/raum', 'Link nach Anmeldung');
select throws_ok($$ select * from event_participants(pg_temp.f('event')) $$, '42501', null,
  'Teilnehmende sehen einander nicht');

select tests.authenticate_as('eltern9a@example.test');
select lives_ok($$ select register_event(pg_temp.f('event')) $$, 'Eltern des Kindes melden sich an');
select tests.authenticate_as('k9a_2@students.invalid');
select throws_ok($$ select register_event(pg_temp.f('event')) $$, 'RS409', null, 'Plätze begrenzt');

select tests.authenticate_as('lehrer9a@example.test');
select is((select count(*)::int from event_participants(pg_temp.f('event'))), 2, 'Lehrkraft sieht Teilnehmende');
select throws_ok($$ select delete_event(pg_temp.f('event')) $$, 'RS424', null, 'Mit Anmeldungen nur absagen');
select tests.authenticate_as('fremd9a@example.test');
select throws_ok($$ select set_event_status(pg_temp.f('event'), 'cancelled') $$, '42501', null, 'Fremde ändern nichts');
select is((select count(*)::int from event_calendar(now(), now() + interval '30 days')), 0, 'Fremde sehen nichts');

select tests.authenticate_as('demo9a@example.test');
select throws_ok($$ select save_event(null, 'school', pg_temp.f('school'), null, array['parent'], 'parent_event', 'x',
  null, null, null, now() + interval '1 day', now() + interval '1 day 1 hour', 'none', null, null) $$, '42501', null,
  'Demo nicht in echten Schulen');

select * from finish();
rollback;
