-- Phase 8: Eltern-Bereich (verknüpfte Kinder, freigegebener Lernfortschritt, Eltern-Materialien,
-- Impulse) und Transparenz für Kinder. Keine Check-ins, Reflexionen oder Antworten.
begin;
select plan(56);

-- Aufbau (alle Namen fiktiv) -----------------------------------------------------
select tests.create_user('eltern8a@example.test', 'parent');
select tests.create_user('eltern8b@example.test', 'parent');
select tests.create_user('eltern8c@example.test', 'parent');
select tests.create_user('eltern8d@example.test', 'parent', null, true);
select tests.create_user('lehrer8@example.test');
select tests.grant_role(tests.user_id('lehrer8@example.test'), 'teacher');
select tests.create_user('redaktion8@example.test');
select tests.grant_role(tests.user_id('redaktion8@example.test'), 'content_manager');
select tests.create_user('k8a@students.invalid', null, 'kind.acht.a');
select tests.create_user('k8b@students.invalid', null, 'kind.acht.b');

create temp table f (k text primary key, id uuid);
grant select, insert, update on f to authenticated, service_role, anon;
insert into f values
  ('school', gen_random_uuid()), ('class_a', gen_random_uuid()), ('class_b', gen_random_uuid()),
  ('product', gen_random_uuid()), ('program', gen_random_uuid()), ('license', gen_random_uuid()),
  ('m1', gen_random_uuid()), ('m2', gen_random_uuid()), ('m3', gen_random_uuid()),
  ('l1', gen_random_uuid()), ('l2', gen_random_uuid()), ('l3', gen_random_uuid()),
  ('p1', gen_random_uuid()), ('p2', gen_random_uuid()), ('p3', gen_random_uuid()), ('p_draft', gen_random_uuid()),
  ('asset', gen_random_uuid()), ('ex', gen_random_uuid());
create function pg_temp.f(p text) returns uuid language sql stable as $$ select id from f where k = p $$;
create function pg_temp.u(p text) returns uuid language sql stable as $$ select tests.user_id(p) $$;

insert into schools (id, name) values (pg_temp.f('school'), 'Familienschule Acht');
insert into school_memberships (school_id, user_id, member_role) values
  (pg_temp.f('school'), pg_temp.u('lehrer8@example.test'), 'teacher');
insert into classes (id, school_id, name, created_by) values
  (pg_temp.f('class_a'), pg_temp.f('school'), '8a', pg_temp.u('lehrer8@example.test')),
  (pg_temp.f('class_b'), pg_temp.f('school'), '8b', pg_temp.u('lehrer8@example.test'));
insert into class_teachers (class_id, teacher_id, is_owner) values
  (pg_temp.f('class_a'), pg_temp.u('lehrer8@example.test'), true),
  (pg_temp.f('class_b'), pg_temp.u('lehrer8@example.test'), true);
insert into class_memberships (class_id, student_id, status) values
  (pg_temp.f('class_a'), pg_temp.u('k8a@students.invalid'), 'active'),
  (pg_temp.f('class_b'), pg_temp.u('k8b@students.invalid'), 'active');

insert into products (id, key, title, is_published)
values (pg_temp.f('product'), 'test_familie_acht', '{"de": "Familientest"}', true);
insert into programs (id, product_id, slug, scene, audience, status)
values (pg_temp.f('program'), pg_temp.f('product'), 'test-familie-acht', 'mountains', 'school', 'published');
insert into program_translations (program_id, locale, title) values
  (pg_temp.f('program'), 'de', 'Familientest'), (pg_temp.f('program'), 'en', 'Family test');
insert into modules (id, program_id, position, status) values
  (pg_temp.f('m1'), pg_temp.f('program'), 1, 'published'),
  (pg_temp.f('m2'), pg_temp.f('program'), 2, 'published'),
  (pg_temp.f('m3'), pg_temp.f('program'), 3, 'published');
insert into module_translations (module_id, locale, title) values
  (pg_temp.f('m1'), 'de', 'Eins'), (pg_temp.f('m2'), 'de', 'Zwei'), (pg_temp.f('m3'), 'de', 'Drei');
insert into media_assets (id, kind, storage_path, mime_type)
values (pg_temp.f('asset'), 'pdf', 'test/acht/eltern.pdf', 'application/pdf');
insert into module_contents (id, module_id, position, kind, audience, media_asset_id, status) values
  (pg_temp.f('l1'), pg_temp.f('m1'), 1, 'text', 'learner', null, 'published'),
  (pg_temp.f('l2'), pg_temp.f('m1'), 2, 'exercise', 'learner', null, 'published'),
  (pg_temp.f('l3'), pg_temp.f('m2'), 1, 'text', 'learner', null, 'published'),
  (pg_temp.f('p1'), pg_temp.f('m1'), 3, 'pdf', 'parent', pg_temp.f('asset'), 'published'),
  (pg_temp.f('p2'), pg_temp.f('m2'), 2, 'text', 'parent', null, 'published'),
  (pg_temp.f('p3'), pg_temp.f('m3'), 1, 'text', 'parent', null, 'published'),
  (pg_temp.f('p_draft'), pg_temp.f('m1'), 4, 'text', 'parent', null, 'draft');
insert into content_translations (content_id, locale, title) values
  (pg_temp.f('l1'), 'de', 'Lernen eins'), (pg_temp.f('l2'), 'de', 'Übung'), (pg_temp.f('l3'), 'de', 'Lernen zwei'),
  (pg_temp.f('p1'), 'de', 'Elternbrief'), (pg_temp.f('p2'), 'de', 'Gesprächsanregung'),
  (pg_temp.f('p3'), 'de', 'Später'), (pg_temp.f('p_draft'), 'de', 'Entwurf');
insert into exercises (id, content_id, position, type) values (pg_temp.f('ex'), pg_temp.f('l2'), 1, 'reflection');
insert into exercise_translations (exercise_id, locale, definition)
values (pg_temp.f('ex'), 'de', '{"prompt": "Was nimmst du mit?"}');

-- Klasse 8a seit 40 Tagen freigeschaltet → Module 1 und 2 verfügbar, Modul 3 nicht. Klasse 8b ohne Lizenz.
insert into licenses (id, product_id, school_id, status, starts_at, ends_at, duration_months, source)
values (pg_temp.f('license'), pg_temp.f('product'), pg_temp.f('school'), 'active',
        now() - interval '40 days', now() + interval '300 days', 12, 'manual');
insert into license_class_assignments (license_id, class_id, first_enabled_at)
values (pg_temp.f('license'), pg_temp.f('class_a'), now() - interval '40 days');

-- Lernaktivität von Kind 8a: Modul 1 vollständig, Modul 2 begonnen.
insert into user_progress (user_id, content_id, status, started_at, completed_at) values
  (pg_temp.u('k8a@students.invalid'), pg_temp.f('l1'), 'completed', now() - interval '10 days', now() - interval '10 days'),
  (pg_temp.u('k8a@students.invalid'), pg_temp.f('l2'), 'completed', now() - interval '3 days', now() - interval '3 days'),
  (pg_temp.u('k8a@students.invalid'), pg_temp.f('l3'), 'started', now() - interval '1 day', null);
insert into learning_events (user_id, content_id, kind, occurred_at) values
  (pg_temp.u('k8a@students.invalid'), pg_temp.f('l1'), 'completed', now() - interval '10 days'),
  (pg_temp.u('k8a@students.invalid'), pg_temp.f('l2'), 'completed', now() - interval '3 days'),
  -- erneuter Abschluss nach Zurücksetzen zählt nicht doppelt
  (pg_temp.u('k8a@students.invalid'), pg_temp.f('l2'), 'completed', now() - interval '2 days'),
  (pg_temp.u('k8a@students.invalid'), pg_temp.f('l3'), 'started', now() - interval '1 day');
insert into exercise_responses (user_id, exercise_id, answer)
values (pg_temp.u('k8a@students.invalid'), pg_temp.f('ex'), '{"text": "GEHEIME-ANTWORT"}');

insert into parent_student_links (parent_id, student_id) values
  (pg_temp.u('eltern8a@example.test'), pg_temp.u('k8a@students.invalid')),
  (pg_temp.u('eltern8b@example.test'), pg_temp.u('k8b@students.invalid'));
insert into parent_student_links (parent_id, student_id, status, revoked_at)
values (pg_temp.u('eltern8c@example.test'), pg_temp.u('k8a@students.invalid'), 'revoked', now());
-- Altbestand mit gemischtem Demo-Status (an der Einlöseprüfung vorbei): darf trotzdem nichts zeigen.
set local session_replication_role = replica;
insert into parent_student_links (parent_id, student_id)
values (pg_temp.u('eltern8d@example.test'), pg_temp.u('k8a@students.invalid'));
set local session_replication_role = origin;

-- Verknüpfte Kinder ------------------------------------------------------------------
select tests.authenticate_as_anon();
select throws_ok($$ select my_children() $$, '42501', null, 'anon kann my_children nicht aufrufen');
select throws_ok($$ select child_progress(pg_temp.f('class_a')) $$, '42501', null, 'anon kann child_progress nicht aufrufen');

select tests.authenticate_as('eltern8a@example.test');
select is(jsonb_array_length(my_children()), 1, 'Elternteil sieht genau das verknüpfte Kind');
select is(my_children() -> 0 ->> 'name', 'k8a', 'Name des Kindes');
select is(my_children() -> 0 -> 'classes' -> 0 ->> 'name', '8a', 'Klasse des Kindes');
select is(my_children() -> 0 -> 'classes' -> 0 ->> 'school', 'Familienschule Acht', 'Schule des Kindes');
select is(jsonb_array_length(my_children() -> 0 -> 'programs'), 1, 'Freigeschaltetes Programm des Kindes');
select is((my_children() -> 0 -> 'programs' -> 0 ->> 'modules_completed')::int, 1, 'Abgeschlossene Module');
select is((my_children() -> 0 -> 'programs' -> 0 ->> 'modules_total')::int, 3, 'Module insgesamt');
select is(my_children('en') -> 0 -> 'programs' -> 0 ->> 'title', 'Family test', 'Programmtitel in der Sprache');

select tests.authenticate_as('eltern8b@example.test');
select is(jsonb_array_length(my_children()), 1, 'Anderes Elternteil sieht nur sein Kind');
select is(my_children() -> 0 ->> 'name', 'k8b', 'Nur das eigene Kind');
select is(jsonb_array_length(my_children() -> 0 -> 'programs'), 0, 'Kind ohne Freischaltung hat keine Programme');

select tests.authenticate_as('eltern8c@example.test');
select is(jsonb_array_length(my_children()), 0, 'Widerrufene Verknüpfung zeigt kein Kind');
select throws_ok($$ select child_progress(pg_temp.u('k8a@students.invalid')) $$, '42501', null,
  'Widerrufene Verknüpfung gibt keinen Fortschritt');

select tests.authenticate_as('eltern8d@example.test');
select is(jsonb_array_length(my_children()), 0, 'Demo-Elternteil sieht kein echtes Kind');
select throws_ok($$ select child_progress(pg_temp.u('k8a@students.invalid')) $$, '42501', null,
  'Demo-Elternteil erhält keinen Fortschritt eines echten Kindes');
select is((select count(*)::int from module_contents where id = pg_temp.f('p1')), 0,
  'Demo-Elternteil sieht keine Materialien über ein echtes Kind');

select tests.authenticate_as('lehrer8@example.test');
select is(jsonb_array_length(my_children()), 0, 'Lehrkraft hat keine Kinder');
select throws_ok($$ select child_progress(pg_temp.u('k8a@students.invalid')) $$, '42501', null,
  'Lehrkraft nutzt nicht die Eltern-Fortschrittsansicht');

select tests.authenticate_as('k8a@students.invalid');
select throws_ok($$ select child_progress(pg_temp.u('k8a@students.invalid')) $$, '42501', null,
  'Kind ruft nicht die Elternansicht auf');

-- Lernfortschritt ---------------------------------------------------------------------
select tests.authenticate_as('eltern8a@example.test');
select is(jsonb_array_length(child_progress(pg_temp.u('k8a@students.invalid')) -> 'completed_modules'), 1,
  'Abgeschlossenes Modul im Zeitraum');
select is(child_progress(pg_temp.u('k8a@students.invalid')) -> 'completed_modules' -> 0 ->> 'title', 'Eins',
  'Titel des abgeschlossenen Moduls');
select is((select sum((w ->> 'completed')::int)::int
             from jsonb_array_elements(child_progress(pg_temp.u('k8a@students.invalid')) -> 'weeks') w), 2,
  'Wochenwerte zählen erstmals abgeschlossene Lerneinheiten');
select ok(jsonb_array_length(child_progress(pg_temp.u('k8a@students.invalid')) -> 'weeks') between 8 and 9,
  'Standardzeitraum etwa acht Wochen');
select is((select array_agg(k order by k) from jsonb_object_keys(
             child_progress(pg_temp.u('k8a@students.invalid')) -> 'weeks' -> 0) k),
  array['completed', 'week_start'], 'Wochenwerte enthalten nur Woche und Anzahl');
select is((select array_agg(k order by k) from jsonb_object_keys(
             child_progress(pg_temp.u('k8a@students.invalid')) -> 'completed_modules' -> 0) k),
  array['completed_on', 'is_placeholder', 'position', 'program_id', 'program_title', 'title'],
  'Abgeschlossene Module: nur Datum und Titel, keine Uhrzeit');
select ok(position('GEHEIME-ANTWORT' in child_progress(pg_temp.u('k8a@students.invalid'))::text) = 0,
  'Keine Übungsantworten im Fortschritt');
select is(jsonb_array_length(child_progress(pg_temp.u('k8a@students.invalid'),
  ((now() at time zone 'Europe/Vienna')::date - 2), null) -> 'completed_modules'), 0,
  'Zeitraum filtert abgeschlossene Module');
select ok(jsonb_array_length(child_progress(pg_temp.u('k8a@students.invalid'), date '2000-01-01', null) -> 'weeks') <= 54,
  'Zeitraum höchstens ein Jahr');
select throws_ok($$ select child_progress(pg_temp.u('k8a@students.invalid'), current_date, current_date - 7) $$,
  '22023', null, 'Ungültiger Zeitraum');
select is((select count(*)::int from exercise_responses), 0, 'Elternteil liest keine Übungsantworten');
select is((select count(*)::int from user_progress), 0, 'Elternteil liest keine Fortschrittsrohdaten');
select is((select count(*)::int from learning_events), 0, 'Elternteil liest keine Lernereignisse');

-- Eltern-Materialien -----------------------------------------------------------------
select is((select array_agg(title order by module_position) from parent_materials(pg_temp.u('k8a@students.invalid'))),
  array['Elternbrief', 'Gesprächsanregung'], 'Nur Materialien freigeschalteter Module, keine Entwürfe');
select is((select count(*)::int from module_contents where audience = 'parent'), 2,
  'Eltern-Inhalte direkt lesbar, soweit für das Kind verfügbar');
select is((select count(*)::int from module_contents where audience = 'learner'), 0,
  'Lerninhalte des Kindes bleiben für Eltern unsichtbar');
select is((select count(*)::int from content_media(pg_temp.f('p1'))), 1, 'Medium des Eltern-Materials abrufbar');
select is((select count(*)::int from content_media(pg_temp.f('l1'))), 0, 'Lerninhalt-Medien nicht abrufbar');

select tests.authenticate_as('eltern8b@example.test');
select is((select count(*)::int from parent_materials(pg_temp.u('k8b@students.invalid'))), 0,
  'Ohne Freischaltung keine Materialien');
select throws_ok($$ select * from parent_materials(pg_temp.u('k8a@students.invalid')) $$, '42501', null,
  'Materialien fremder Kinder nicht abrufbar');
select is((select count(*)::int from module_contents where id = pg_temp.f('p1')), 0, 'Fremdes Material unsichtbar');

select tests.authenticate_as('lehrer8@example.test');
select is((select count(*)::int from module_contents where audience = 'parent'), 0,
  'Lehrkräfte erhalten Eltern-Materialien nicht automatisch');
select tests.authenticate_as('k8a@students.invalid');
select is((select count(*)::int from module_contents where audience = 'parent'), 0, 'Kinder sehen keine Eltern-Materialien');

-- Transparenz für das Kind -------------------------------------------------------------
select is((select count(*)::int from my_parent_viewers()), 2,
  'Kind sieht alle aktiven Verknüpfungen (auch fehlerhafte Altbestände)');
select tests.authenticate_as('eltern8a@example.test');
select is((select count(*)::int from my_parent_viewers()), 0, 'Eltern haben selbst keine Betrachter:innen');

-- Impulse -----------------------------------------------------------------------------
select throws_ok($$ select save_family_impulse(null, 'de', 'Titel', 'Text', 'published') $$, '42501', null,
  'Eltern pflegen keine Impulse');
select throws_ok($$ insert into family_impulses (locale, title, body) values ('de', 'x', 'y') $$, '42501', null,
  'Impulse nicht direkt schreibbar');
select tests.authenticate_as('redaktion8@example.test');
select lives_ok($$ select save_family_impulse(null, 'de', '[TEST] Impuls', '[TEST] Text', 'published') $$,
  'Redaktion veröffentlicht einen Impuls');
select lives_ok($$ select save_family_impulse(null, 'de', '[TEST] Entwurf', '[TEST] Text', 'draft') $$,
  'Redaktion speichert einen Entwurf');
select tests.authenticate_as('eltern8a@example.test');
select is((select array_agg(title) from current_family_impulse('de')), array['[TEST] Impuls'],
  'Aktueller Impuls (nur veröffentlicht)');
select is((select count(*)::int from family_impulses), 1, 'Entwürfe unsichtbar');
select is((select count(*)::int from current_family_impulse('en')), 0, 'Ohne Impuls in der Sprache: leer (Platzhalter)');

-- Widerruf -----------------------------------------------------------------------------
select lives_ok($$ select revoke_parent_link((select id from parent_student_links
                    where parent_id = auth.uid() and status = 'active')) $$, 'Elternteil löst die Verknüpfung');
select is(jsonb_array_length(my_children()), 0, 'Nach dem Lösen kein Kind mehr');
select is((select count(*)::int from module_contents where audience = 'parent'), 0, 'Nach dem Lösen keine Materialien');

select * from finish();
rollback;
