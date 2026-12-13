-- Phase 9: CMS (Programme, Module, Inhalte, Übungen, Reihenfolge, Status, Versionen) und Medien.
begin;
select plan(48);

select tests.create_user('cms_redaktion@example.test');
select tests.grant_role(tests.user_id('cms_redaktion@example.test'), 'content_manager');
select tests.create_user('cms_support@example.test');
select tests.grant_role(tests.user_id('cms_support@example.test'), 'support');
select tests.create_user('cms_lehrer@example.test');
select tests.grant_role(tests.user_id('cms_lehrer@example.test'), 'teacher');
select tests.create_user('cms_k1@students.invalid', null, 'cms.kind.eins');

create temp table f (k text primary key, id uuid);
grant select, insert, update on f to authenticated, service_role, anon;
create function pg_temp.f(p text) returns uuid language sql stable as $$ select id from f where k = p $$;
create function pg_temp.u(p text) returns uuid language sql stable as $$ select tests.user_id(p) $$;

-- Nicht-Redaktion -----------------------------------------------------------------------
select tests.authenticate_as('cms_lehrer@example.test');
select throws_ok($$ select cms_save_program(null, 'test-cms', 'teal', 'all', 'de', 'all', null,
  '[{"locale": "de", "title": "x"}]') $$, '42501', null, 'Lehrkraft kann keine Programme anlegen');
select throws_ok($$ select cms_create_media('image', 'image/png', 100, 'a.png') $$, '42501', null,
  'Lehrkraft kann keine Medien anlegen');
select tests.authenticate_as('cms_support@example.test');
select throws_ok($$ select cms_save_program(null, 'test-cms', 'teal', 'all', 'de', 'all', null,
  '[{"locale": "de", "title": "x"}]') $$, '42501', null, 'Support kann keine Programme anlegen');
select tests.authenticate_as_anon();
select throws_ok($$ select cms_reorder('programs', null, '{}') $$, '42501', null, 'anon ohne CMS');

-- Programm anlegen ----------------------------------------------------------------------
select tests.authenticate_as('cms_redaktion@example.test');
select throws_ok($$ select cms_save_program(null, 'Ungültig Slug', 'teal', 'all', 'de', 'all', null,
  '[{"locale": "de", "title": "x"}]') $$, '22023', null, 'Slug wird geprüft');
select throws_ok($$ select cms_save_program(null, 'test-cms', 'teal', 'all', 'de', 'all', null,
  '[{"locale": "fr", "title": "x"}]') $$, '22023', null, 'Nur de/en');
select throws_ok($$ select cms_save_program(null, 'test-cms', 'teal', 'all', 'de', 'all', null,
  '[{"locale": "de", "title": "x"}, {"locale": "de", "title": "y"}]') $$, '22023', null, 'Sprache höchstens einmal');
select throws_ok($$ select cms_save_program(null, 'school-of-joy-de', 'teal', 'all', 'de', 'all', null,
  '[{"locale": "de", "title": "x"}]') $$, 'RS410', null, 'Slug eindeutig');
insert into f select 'program', cms_save_program(null, 'test-cms', 'teal', 'all', 'de', 'all', null,
  '[{"locale": "de", "title": "[TEST] Programm", "description": "Beschreibung"}, {"locale": "en", "title": "[TEST] Program"}]');
select is((select status from programs where id = pg_temp.f('program')), 'draft', 'Neues Programm ist Entwurf');
select is((select count(*)::int from program_translations where program_id = pg_temp.f('program')), 2, 'Zwei Sprachen');
select ok((select not is_published from products p join programs pr on pr.product_id = p.id
            where pr.id = pg_temp.f('program')), 'Zugehöriges Produkt unveröffentlicht angelegt');
select lives_ok($$ select cms_save_program(pg_temp.f('program'), 'test-cms', 'beach', 'all', 'de', 'monthly', null,
  '[{"locale": "de", "title": "[TEST] Programm neu"}]') $$, 'Programm bearbeiten');
select is((select count(*)::int from program_translations where program_id = pg_temp.f('program')), 1,
  'Entfernte Sprache wird gelöscht');
select is((select count(*)::int from content_versions where entity_id = pg_temp.f('program')), 1,
  'Vorherige Fassung gesichert');

-- Module und Inhalte --------------------------------------------------------------------
insert into f select 'm1', cms_save_module(null, pg_temp.f('program'), null, false,
  '[{"locale": "de", "title": "[TEST] Modul A", "learning_goals": ["Ziel 1", " ", "Ziel 2"]}]');
insert into f select 'm2', cms_save_module(null, pg_temp.f('program'), null, true,
  '[{"locale": "de", "title": "[TEST] Modul B"}]');
select is((select array_agg(position order by position) from modules where program_id = pg_temp.f('program')),
  array[1, 2], 'Module werden angehängt');
select is((select learning_goals from module_translations where module_id = pg_temp.f('m1')),
  array['Ziel 1', 'Ziel 2'], 'Leere Lernziele werden entfernt');
select lives_ok($$ select cms_reorder('modules', pg_temp.f('program'), array[pg_temp.f('m2'), pg_temp.f('m1')]) $$,
  'Module umsortieren');
select is((select position from modules where id = pg_temp.f('m2')), 1, 'Neue Reihenfolge');
select throws_ok($$ select cms_reorder('modules', pg_temp.f('program'), array[pg_temp.f('m2')]) $$, '22023', null,
  'Reihenfolge muss vollständig sein');

reset role;
insert into media_assets (id, kind, storage_path, mime_type, status)
values ('a0000000-0000-4000-a000-000000000001', 'video', 'test/cms/v.mp4', 'video/mp4', 'ready'),
       ('a0000000-0000-4000-a000-000000000002', 'image', 'test/cms/i.png', 'image/png', 'ready'),
       ('a0000000-0000-4000-a000-000000000003', 'video', 'test/cms/p.mp4', 'video/mp4', 'pending');
select tests.authenticate_as('cms_redaktion@example.test');
select throws_ok($$ select cms_save_content(null, pg_temp.f('m1'), 'audio', 'learner',
  'a0000000-0000-4000-a000-000000000001', null, null, true, '[{"locale": "de", "title": "x"}]') $$, '22023', null,
  'Medium muss zum Inhaltstyp passen');
select throws_ok($$ select cms_save_content(null, pg_temp.f('m1'), 'video', 'learner',
  'a0000000-0000-4000-a000-000000000003', null, null, true, '[{"locale": "de", "title": "x"}]') $$, '22023', null,
  'Nicht fertig hochgeladene Medien nicht verwendbar');
insert into f select 'c_video', cms_save_content(null, pg_temp.f('m1'), 'video', 'learner',
  'a0000000-0000-4000-a000-000000000001', null, 120, true, '[{"locale": "de", "title": "[TEST] Video"}]');
insert into f select 'c_ex', cms_save_content(null, pg_temp.f('m1'), 'exercise', 'learner', null, null, null, true,
  '[{"locale": "de", "title": "[TEST] Übung", "body": "Text mit Bild ![Bild](media:a0000000-0000-4000-a000-000000000002)"}]');
select is((select status from module_contents where id = pg_temp.f('c_video')), 'draft', 'Inhalt startet als Entwurf');

-- Übungen
select throws_ok($$ select cms_save_exercise(null, pg_temp.f('c_video'), 'reflection',
  '[{"locale": "de", "definition": {"prompt": "x"}}]') $$, 'P0002', null, 'Übungen nur in Übungs-/Workbook-Inhalten');
select throws_ok($$ select cms_save_exercise(null, pg_temp.f('c_ex'), 'reflection',
  '[{"locale": "de", "definition": {"prompt": ""}}]') $$, '22023', null, 'Frage ist Pflicht');
insert into f select 'ex', cms_save_exercise(null, pg_temp.f('c_ex'), 'reflection',
  '[{"locale": "de", "definition": {"prompt": "[TEST] Was nimmst du mit?"}}]');
select throws_ok($$ select cms_save_content(pg_temp.f('c_ex'), pg_temp.f('m1'), 'text', 'learner', null, null, null,
  true, '[{"locale": "de", "title": "x"}]') $$, 'RS424', null, 'Typwechsel nicht bei vorhandenen Übungen');

-- Veröffentlichen, Lernspuren, Löschen -----------------------------------------------------------
select lives_ok($$ select cms_set_status('content', pg_temp.f('c_ex'), 'published') $$, 'Redaktion veröffentlicht');
select lives_ok($$ select cms_set_status('module', pg_temp.f('m1'), 'published') $$, 'Modul veröffentlicht');
select lives_ok($$ select cms_set_status('program', pg_temp.f('program'), 'published') $$, 'Programm veröffentlicht');
select throws_ok($$ select cms_delete('content', pg_temp.f('c_ex')) $$, 'RS424', null,
  'Veröffentlichte Inhalte nur archivieren');
reset role;
insert into exercise_responses (user_id, exercise_id, answer)
values (pg_temp.u('cms_k1@students.invalid'), pg_temp.f('ex'), '{"text": "privat"}');
select tests.authenticate_as('cms_redaktion@example.test');
select throws_ok($$ select cms_delete('exercise', pg_temp.f('ex')) $$, 'RS424', null,
  'Übung mit Antworten nicht löschbar');
select throws_ok($$ select cms_save_exercise(pg_temp.f('ex'), pg_temp.f('c_ex'), 'free_text',
  '[{"locale": "de", "definition": {"prompt": "x"}}]') $$, 'RS424', null, 'Typwechsel nicht bei vorhandenen Antworten');
select lives_ok($$ select cms_save_exercise(pg_temp.f('ex'), pg_temp.f('c_ex'), 'reflection',
  '[{"locale": "de", "definition": {"prompt": "[TEST] Geänderte Frage"}}]') $$, 'Formulierung bleibt änderbar');
select is((select count(*)::int from exercise_responses), 0, 'Redaktion liest keine Antworten');
select lives_ok($$ select cms_set_status('content', pg_temp.f('c_ex'), 'archived') $$, 'Archivieren');
select lives_ok($$ select cms_delete('content', pg_temp.f('c_video')) $$, 'Entwurf ohne Lernspuren löschbar');

-- Versionen -----------------------------------------------------------------------------------------
select lives_ok($$ select cms_restore_version((select id from content_versions
  where entity_id = pg_temp.f('ex') and action = 'update' order by created_at limit 1)) $$, 'Fassung wiederherstellen');
select is((select definition ->> 'prompt' from exercise_translations where exercise_id = pg_temp.f('ex')),
  '[TEST] Was nimmst du mit?', 'Frühere Formulierung zurück');

-- Duplizieren ---------------------------------------------------------------------------------------
insert into f select 'm_copy', cms_duplicate_module(pg_temp.f('m1'));
select is((select status from modules where id = pg_temp.f('m_copy')), 'draft', 'Kopie ist Entwurf');
select is((select title from module_translations where module_id = pg_temp.f('m_copy')), '[TEST] Modul A (Kopie)',
  'Kopie gekennzeichnet');
select is((select count(*)::int from module_contents where module_id = pg_temp.f('m_copy')), 0,
  'Archivierte Inhalte werden nicht kopiert');

-- Medien ----------------------------------------------------------------------------------------------
select throws_ok($$ select cms_create_media('image', 'image/svg+xml', 100, 'x.svg') $$, '22023', null,
  'SVG nicht erlaubt');
select throws_ok($$ select cms_create_media('image', 'image/png', 20000000, 'x.png') $$, '22023', null,
  'Bildgröße begrenzt');
select ok((cms_create_media('video', 'video/mp4', 1000, 'film.mp4', '[TEST] Film') ->> 'path') ~ '^cms/video/[0-9a-f-]+\.mp4$',
  'Speicherpfad vom Server vergeben');
select is(cms_media_usage('a0000000-0000-4000-a000-000000000002'), 1, 'Bild im Text wird als Verwendung erkannt');
select throws_ok($$ select cms_delete_media('a0000000-0000-4000-a000-000000000002') $$, 'RS424', null,
  'Verwendete Medien nicht löschbar');

-- Bilder im Text: nur mit Inhaltszugriff
select tests.authenticate_as('cms_k1@students.invalid');
select is((select count(*)::int from content_image(pg_temp.f('c_ex'), 'a0000000-0000-4000-a000-000000000002')), 0,
  'Ohne Lizenz kein Bild');
select is((select count(*)::int from content_versions), 0, 'Versionen nur für die Redaktion');
select throws_ok($$ select cms_media_path('a0000000-0000-4000-a000-000000000002') $$, '42501', null,
  'Medienpfade nur für die Redaktion');

select * from finish();
rollback;
