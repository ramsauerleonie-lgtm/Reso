-- Phase 5: Programme, Modulfreischaltung, Inhaltszugriff, Medien, Fortschritt, Übungsantworten.
begin;
select plan(64);

-- Aufbau (alle Namen fiktiv) -----------------------------------------------------
select tests.create_user('admin5@example.test');
select tests.grant_role(tests.user_id('admin5@example.test'), 'super_admin');
select tests.create_user('redaktion5@example.test');
select tests.grant_role(tests.user_id('redaktion5@example.test'), 'content_manager');
select tests.create_user('lehrer5a@example.test');
select tests.grant_role(tests.user_id('lehrer5a@example.test'), 'teacher');
select tests.create_user('lehrer5b@example.test');
select tests.grant_role(tests.user_id('lehrer5b@example.test'), 'teacher');
select tests.create_user('privat5@example.test', 'private_participant');
select tests.create_user('s51@students.invalid', null, 'schueler.fuenf.eins');
select tests.create_user('s52@students.invalid', null, 'schueler.fuenf.zwei');

create temp table f (k text primary key, id uuid);
grant select on f to authenticated, service_role, anon;
insert into f values
  ('school_a', gen_random_uuid()), ('school_b', gen_random_uuid()),
  ('class_a', gen_random_uuid()), ('class_b', gen_random_uuid()),
  ('product', gen_random_uuid()), ('draft_product', gen_random_uuid()),
  ('program', gen_random_uuid()), ('draft_program', gen_random_uuid()),
  ('m1', gen_random_uuid()), ('m2', gen_random_uuid()), ('m3', gen_random_uuid()), ('mdraft', gen_random_uuid()),
  ('c1_video', gen_random_uuid()), ('c1_exercise', gen_random_uuid()), ('c1_teacher', gen_random_uuid()),
  ('c2_audio', gen_random_uuid()), ('c3_video', gen_random_uuid()),
  ('asset_video', gen_random_uuid()), ('asset_captions', gen_random_uuid()),
  ('ex1', gen_random_uuid()), ('license', gen_random_uuid()), ('private_license', gen_random_uuid());
create function pg_temp.f(p text) returns uuid language sql stable as $$ select id from f where k = p $$;

insert into schools (id, name) values (pg_temp.f('school_a'), 'Testschule Fünf A'), (pg_temp.f('school_b'), 'Testschule Fünf B');
insert into school_memberships (school_id, user_id, member_role) values
  (pg_temp.f('school_a'), tests.user_id('lehrer5a@example.test'), 'teacher'),
  (pg_temp.f('school_b'), tests.user_id('lehrer5b@example.test'), 'teacher');
insert into classes (id, school_id, name, created_by) values
  (pg_temp.f('class_a'), pg_temp.f('school_a'), '5a', tests.user_id('lehrer5a@example.test')),
  (pg_temp.f('class_b'), pg_temp.f('school_b'), '5b', tests.user_id('lehrer5b@example.test'));
insert into class_teachers (class_id, teacher_id, is_owner) values
  (pg_temp.f('class_a'), tests.user_id('lehrer5a@example.test'), true),
  (pg_temp.f('class_b'), tests.user_id('lehrer5b@example.test'), true);
insert into class_memberships (class_id, student_id, status) values
  (pg_temp.f('class_a'), tests.user_id('s51@students.invalid'), 'active'),
  (pg_temp.f('class_b'), tests.user_id('s52@students.invalid'), 'active');

insert into products (id, key, title, is_published) values
  (pg_temp.f('product'), 'test_programm_fuenf', '{"de": "Testprogramm"}', true),
  (pg_temp.f('draft_product'), 'test_entwurf_fuenf', '{"de": "Testentwurf"}', false);
insert into programs (id, product_id, slug, scene, audience, status) values
  (pg_temp.f('program'), pg_temp.f('product'), 'test-programm-fuenf', 'mountains', 'school', 'published'),
  (pg_temp.f('draft_program'), pg_temp.f('draft_product'), 'test-entwurf-fuenf', 'teal', 'all', 'draft');
insert into program_translations (program_id, locale, title) values
  (pg_temp.f('program'), 'de', 'Testprogramm'), (pg_temp.f('draft_program'), 'de', 'Testentwurf');
insert into modules (id, program_id, position, status) values
  (pg_temp.f('m1'), pg_temp.f('program'), 1, 'published'),
  (pg_temp.f('m2'), pg_temp.f('program'), 2, 'published'),
  (pg_temp.f('m3'), pg_temp.f('program'), 3, 'published'),
  (pg_temp.f('mdraft'), pg_temp.f('program'), 4, 'draft');
insert into module_translations (module_id, locale, title) values
  (pg_temp.f('m1'), 'de', 'Eins'), (pg_temp.f('m2'), 'de', 'Zwei'), (pg_temp.f('m3'), 'de', 'Drei'),
  (pg_temp.f('mdraft'), 'de', 'Entwurf');
insert into media_assets (id, kind, storage_path, mime_type) values
  (pg_temp.f('asset_video'), 'video', 'test/fuenf/video.mp4', 'video/mp4'),
  (pg_temp.f('asset_captions'), 'captions', 'test/fuenf/video.de.vtt', 'text/vtt');
insert into module_contents (id, module_id, position, kind, audience, media_asset_id, captions_asset_id, status) values
  (pg_temp.f('c1_video'), pg_temp.f('m1'), 1, 'video', 'learner', pg_temp.f('asset_video'), pg_temp.f('asset_captions'), 'published'),
  (pg_temp.f('c1_exercise'), pg_temp.f('m1'), 2, 'exercise', 'learner', null, null, 'published'),
  (pg_temp.f('c1_teacher'), pg_temp.f('m1'), 3, 'pdf', 'teacher', pg_temp.f('asset_video'), null, 'published'),
  (pg_temp.f('c2_audio'), pg_temp.f('m2'), 1, 'audio', 'learner', null, null, 'published'),
  (pg_temp.f('c3_video'), pg_temp.f('m3'), 1, 'video', 'learner', pg_temp.f('asset_video'), null, 'published');
insert into content_translations (content_id, locale, title) values
  (pg_temp.f('c1_video'), 'de', 'Video'), (pg_temp.f('c1_exercise'), 'de', 'Übung'),
  (pg_temp.f('c1_teacher'), 'de', 'Material Lehrkräfte'), (pg_temp.f('c2_audio'), 'de', 'Audio'),
  (pg_temp.f('c3_video'), 'de', 'Video drei');
insert into exercises (id, content_id, position, type) values (pg_temp.f('ex1'), pg_temp.f('c1_exercise'), 1, 'reflection');
insert into exercise_translations (exercise_id, locale, definition)
values (pg_temp.f('ex1'), 'de', '{"prompt": "Was nimmst du mit?"}');

-- Schullizenz seit 40 Tagen für Klasse 5a freigeschaltet → Module 1 und 2 verfügbar, 3 noch nicht.
insert into licenses (id, product_id, school_id, status, starts_at, ends_at, duration_months, source)
values (pg_temp.f('license'), pg_temp.f('product'), pg_temp.f('school_a'), 'active',
        now() - interval '40 days', now() + interval '300 days', 12, 'manual');
insert into license_class_assignments (license_id, class_id, first_enabled_at)
values (pg_temp.f('license'), pg_temp.f('class_a'), now() - interval '40 days');
-- Persönliche Lizenz, gerade gestartet → nur Modul 1.
insert into licenses (id, product_id, user_id, status, starts_at, ends_at, duration_months, source)
values (pg_temp.f('private_license'), pg_temp.f('product'), tests.user_id('privat5@example.test'), 'active',
        now() - interval '1 hour', now() + interval '1 year', 12, 'manual');

-- Sichtbarkeit von Programmen und Modulen ----------------------------------------------
select tests.authenticate_as('s51@students.invalid');
select is((select count(*)::int from programs where id = pg_temp.f('program')), 1, 'Veröffentlichtes Programm sichtbar');
select is((select count(*)::int from programs where id = pg_temp.f('draft_program')), 0, 'Entwurf für Schüler:in unsichtbar');
select is((select count(*)::int from modules where program_id = pg_temp.f('program')), 3, 'Nur veröffentlichte Module sichtbar');
select is((select count(*)::int from module_translations where module_id = pg_temp.f('m3')), 1,
  'Titel gesperrter Module sind sichtbar (Modulliste)');
select is((select count(*)::int from media_assets), 0, 'Speicherpfade sind nicht direkt lesbar');

select tests.authenticate_as('redaktion5@example.test');
select is((select count(*)::int from programs where id = pg_temp.f('draft_program')), 1, 'Redaktion sieht Entwürfe');
select is((select count(*)::int from modules where id = pg_temp.f('mdraft')), 1, 'Redaktion sieht Modulentwürfe');

select tests.authenticate_as_anon();
select throws_ok($$ select count(*) from programs $$, '42501', null, 'anon hat keinen Zugriff auf Programme');

-- Freischaltung ------------------------------------------------------------------------
select tests.authenticate_as('s51@students.invalid');
select ok(private.module_is_available(pg_temp.f('m1')), 'Modul 1 ab Freischaltung verfügbar');
select ok(private.module_is_available(pg_temp.f('m2')), 'Modul 2 nach einem Monat verfügbar');
select ok(not private.module_is_available(pg_temp.f('m3')), 'Modul 3 erst nach zwei Monaten');
select is((select array_agg(state order by position) from program_modules(pg_temp.f('program'))),
  array['available', 'available', 'locked'], 'Modulliste zeigt Status');

select tests.authenticate_as('privat5@example.test');
select is((select array_agg(state order by position) from program_modules(pg_temp.f('program'))),
  array['available', 'locked', 'locked'], 'Persönliche Lizenz: Freischaltung ab Lizenzbeginn');

select tests.authenticate_as('s52@students.invalid');
select is((select array_agg(state order by position) from program_modules(pg_temp.f('program'))),
  array['locked', 'locked', 'locked'], 'Ohne Lizenz alles gesperrt');
select is((select count(*)::int from my_programs()), 0, 'Ohne Lizenz keine eigenen Programme');

-- Inhalte ------------------------------------------------------------------------------
select tests.authenticate_as('s51@students.invalid');
select is((select count(*)::int from module_contents where module_id = pg_temp.f('m1')), 2,
  'Schüler:in sieht Lerninhalte von Modul 1, aber kein Lehrkräftematerial');
select is((select count(*)::int from module_contents where module_id = pg_temp.f('m3')), 0, 'Inhalte gesperrter Module unsichtbar');
select is((select count(*)::int from exercise_translations where exercise_id = pg_temp.f('ex1')), 1, 'Übungsdefinition sichtbar');
select is((select storage_path from content_media(pg_temp.f('c1_video'))), 'test/fuenf/video.mp4', 'Medienpfad für berechtigten Inhalt');
select is((select storage_path from content_media(pg_temp.f('c1_video'), 'captions')), 'test/fuenf/video.de.vtt', 'Untertitelpfad');
select is((select count(*)::int from content_media(pg_temp.f('c3_video'))), 0, 'Kein Medienpfad für gesperrtes Modul');
select is((select count(*)::int from content_media(pg_temp.f('c1_teacher'))), 0, 'Kein Lehrkräftematerial für Schüler:innen');

select tests.authenticate_as('s52@students.invalid');
select is((select count(*)::int from module_contents where module_id = pg_temp.f('m1')), 0, 'Ohne Lizenz keine Inhalte');
select is((select count(*)::int from content_media(pg_temp.f('c1_video'))), 0, 'Ohne Lizenz kein Medienpfad');

select tests.authenticate_as('lehrer5a@example.test');
select is((select count(*)::int from module_contents where module_id in (pg_temp.f('m1'), pg_temp.f('m3'))), 4,
  'Lehrkraft der Klasse sieht alle Module inkl. Lehrkräftematerial (Vorschau)');
select is((select count(*)::int from content_media(pg_temp.f('c1_teacher'))), 1, 'Lehrkraft erhält Lehrkräftematerial');
select throws_ok($$ select record_progress(pg_temp.f('c3_video'), 0, false) $$, '42501', null,
  'Vorschau zählt nicht als Lernfortschritt');

select tests.authenticate_as('lehrer5b@example.test');
select is((select count(*)::int from module_contents where module_id = pg_temp.f('m1')), 0, 'Fremde Lehrkraft ohne Lizenz sieht nichts');

-- Fortschritt --------------------------------------------------------------------------
select tests.authenticate_as('s51@students.invalid');
select throws_ok($$ insert into user_progress (user_id, content_id, status) values (auth.uid(), pg_temp.f('c1_video'), 'completed') $$,
  '42501', null, 'Fortschritt nicht direkt schreibbar');
select is(record_progress(pg_temp.f('c1_video'), 125, false) ->> 'status', 'started', 'Video begonnen');
select is((select position_seconds from user_progress where content_id = pg_temp.f('c1_video')), 125, 'Position gespeichert');
select is((select state from program_modules(pg_temp.f('program')) where position = 1), 'started', 'Modul 1 begonnen');
select throws_ok($$ select record_progress(pg_temp.f('c3_video'), 0, true) $$, '42501', null, 'Gesperrtes Modul nicht abschließbar');
select throws_ok($$ select record_progress(pg_temp.f('c1_teacher'), 0, true) $$, '42501', null, 'Lehrkräftematerial zählt nicht');
select lives_ok($$ select record_progress(pg_temp.f('c1_video'), 500, true) $$, 'Video abgeschlossen');
select lives_ok($$ select record_progress(pg_temp.f('c1_exercise'), 0, true) $$, 'Übung abgeschlossen');
select is(record_progress(pg_temp.f('c1_video'), 10, false) ->> 'status', 'completed', 'Abschluss wird nicht zurückgestuft');
select is((select state from program_modules(pg_temp.f('program')) where position = 1), 'completed', 'Modul 1 abgeschlossen');
select is((select modules_completed from my_programs() where program_id = pg_temp.f('program')), 1, 'Programmfortschritt 1 Modul');
select is((select class_name from my_programs() where program_id = pg_temp.f('program')), '5a', 'Herkunft: Klasse');
select is((select count(*)::int from learning_events where kind = 'completed'), 2, 'Zwei Abschlüsse im Verlauf');
select is((my_learning_stats('Europe/Vienna') ->> 'week_completed')::int, 2, 'Wochenstatistik aus Lernaktivität');
select is((my_learning_stats('Europe/Vienna') ->> 'streak_days')::int, 1, 'Serie: 1 Tag');
select is((my_learning_stats('Nicht/Vorhanden') ->> 'goal')::int, 5, 'Unbekannte Zeitzone fällt sicher zurück');

-- Übungsantworten ----------------------------------------------------------------------
select lives_ok($$ select save_exercise_response(pg_temp.f('ex1'), '{"text": "Privat"}') $$, 'Antwort gespeichert');
select throws_ok($$ select save_exercise_response(pg_temp.f('ex1'), '["kein Objekt"]') $$, '22023', null, 'Ungültige Antwort abgelehnt');
select throws_ok($$ insert into exercise_responses (user_id, exercise_id, answer) values (auth.uid(), pg_temp.f('ex1'), '{}') $$,
  '42501', null, 'Antworten nicht direkt schreibbar');

select tests.authenticate_as('lehrer5a@example.test');
select is((select count(*)::int from exercise_responses), 0, 'Lehrkraft sieht keine Antworten');
select is((select count(*)::int from user_progress), 0, 'Lehrkraft sieht keinen Einzelfortschritt direkt');
select is((select modules_completed from class_learning_overview(pg_temp.f('class_a'))
            where student_id = tests.user_id('s51@students.invalid')), 1, 'Klassenübersicht: abgeschlossene Module');
select is((select last_activity_on from class_learning_overview(pg_temp.f('class_a'))
            where student_id = tests.user_id('s51@students.invalid')) is not null, true, 'Klassenübersicht: letzte Aktivität (Datum)');
select tests.authenticate_as('lehrer5b@example.test');
select throws_ok($$ select * from class_learning_overview(pg_temp.f('class_a')) $$, '42501', null, 'Fremde Klasse: keine Übersicht');

select tests.authenticate_as('admin5@example.test');
select is((select count(*)::int from exercise_responses), 0, 'Super-Admin sieht keine Antworten');
select is((select count(*)::int from learning_events), 0, 'Super-Admin sieht keinen fremden Verlauf');

-- Notizen und Merkliste ----------------------------------------------------------------
select tests.authenticate_as('s51@students.invalid');
select lives_ok($$ insert into module_notes (user_id, module_id, body) values (auth.uid(), pg_temp.f('m1'), 'Meine Notiz') $$,
  'Notiz zu verfügbarem Modul');
select throws_ok($$ insert into module_notes (user_id, module_id, body) values (auth.uid(), pg_temp.f('m3'), 'X') $$,
  '42501', null, 'Keine Notiz zu gesperrtem Modul');
select throws_ok($$ insert into bookmarks (user_id, target_type, target_id) values (tests.user_id('s52@students.invalid'), 'module', pg_temp.f('m1')) $$,
  '42501', null, 'Keine Merkliste für andere');
select tests.authenticate_as('s52@students.invalid');
select is((select count(*)::int from module_notes), 0, 'Fremde Notizen unsichtbar');

-- Freischaltregeln, Ablauf, Sperre -----------------------------------------------------
select tests.authenticate_as('lehrer5a@example.test');
select throws_ok($$ select admin_set_program_unlock_mode(pg_temp.f('program'), 'all') $$, '42501', null,
  'Lehrkraft ändert keine Freischaltregel');
select tests.authenticate_as('redaktion5@example.test');
select lives_ok($$ select admin_set_program_unlock_mode(pg_temp.f('program'), 'manual') $$, 'Redaktion stellt auf manuell');
select lives_ok($$ select admin_set_module_unlock(pg_temp.f('m3'), pg_temp.f('class_a'), null, now() - interval '1 minute') $$,
  'Modul 3 für Klasse 5a freigeschaltet');
select tests.authenticate_as('s51@students.invalid');
select is((select array_agg(state order by position) from program_modules(pg_temp.f('program'))),
  array['completed', 'locked', 'available'], 'Manuell: begonnenes Modul bleibt, Modul 2 gesperrt, Modul 3 per Freischaltung');

select tests.clear_authentication();
update licenses set status = 'suspended' where id = pg_temp.f('license');
select tests.authenticate_as('s51@students.invalid');
select is((select count(*)::int from module_contents where module_id = pg_temp.f('m1')), 0, 'Pausierte Lizenz sperrt Inhalte');
select tests.clear_authentication();
update licenses set status = 'active' where id = pg_temp.f('license');
update profiles set access_disabled_at = now() where id = tests.user_id('s51@students.invalid');
select tests.authenticate_as('s51@students.invalid');
select throws_ok($$ select record_progress(pg_temp.f('c1_video'), 0, true) $$, '42501', null, 'Gesperrtes Konto lernt nicht');

select tests.clear_authentication();
select * from finish();
rollback;
