-- Phase 10: Benachrichtigungen (In-App/E-Mail/Push), neutrale Kauf-Schnittstelle mit Testmodus, KI-Schalter.
begin;
select plan(110);

-- Aufbau (alle Namen fiktiv) -----------------------------------------------------
select tests.create_user('lehrer10@example.test');
select tests.grant_role(tests.user_id('lehrer10@example.test'), 'teacher');
select tests.create_user('kollege10@example.test');
select tests.grant_role(tests.user_id('kollege10@example.test'), 'teacher');
select tests.create_user('eltern10@example.test', 'parent');
select tests.create_user('demo10@example.test', 'parent', null, true);
select tests.create_user('admin10@example.test');
select tests.grant_role(tests.user_id('admin10@example.test'), 'super_admin');
select tests.create_user('schuladmin10@example.test');
select tests.create_user('lizenz10@example.test');
select tests.grant_role(tests.user_id('lizenz10@example.test'), 'license_manager');
select tests.create_user('k10_' || i || '@students.invalid', null, 'kind.zehn.' || i) from generate_series(1, 2) i;
update auth.users set email_confirmed_at = now()
 where email in ('lehrer10@example.test', 'admin10@example.test', 'demo10@example.test', 'kollege10@example.test');

create temp table f (k text primary key, id uuid);
grant select, insert, update on f to authenticated, service_role, anon;
insert into f values ('school', gen_random_uuid()), ('class', gen_random_uuid()), ('product', gen_random_uuid()),
  ('conv', gen_random_uuid()), ('project', gen_random_uuid()), ('group', gen_random_uuid());
create function pg_temp.f(p text) returns uuid language sql stable as $$ select id from f where k = p $$;
create function pg_temp.u(p text) returns uuid language sql stable as $$ select tests.user_id(p) $$;
create function pg_temp.notes(p text, p_kind text) returns integer language sql stable security definer as $$
  select count(*)::integer from public.notifications where user_id = tests.user_id(p) and kind = p_kind $$;
grant execute on function pg_temp.notes(text, text) to authenticated, service_role;
create function pg_temp.keys(p text) returns setof text language sql stable security definer as $$
  select dedupe_key from public.notifications where user_id = tests.user_id(p) $$;
grant execute on function pg_temp.keys(text) to authenticated, service_role;

insert into schools (id, name) values (pg_temp.f('school'), 'Benachrichtigungsschule Zehn');
select tests.grant_role(pg_temp.u('schuladmin10@example.test'), 'school_admin', pg_temp.f('school'));
insert into school_memberships (school_id, user_id, member_role) values
  (pg_temp.f('school'), pg_temp.u('lehrer10@example.test'), 'teacher'),
  (pg_temp.f('school'), pg_temp.u('kollege10@example.test'), 'teacher');
insert into classes (id, school_id, name, created_by)
  values (pg_temp.f('class'), pg_temp.f('school'), '10a', pg_temp.u('lehrer10@example.test'));
insert into class_teachers (class_id, teacher_id, is_owner)
  values (pg_temp.f('class'), pg_temp.u('lehrer10@example.test'), true);
insert into class_memberships (class_id, student_id, status)
  select pg_temp.f('class'), pg_temp.u('k10_' || i || '@students.invalid'), 'active' from generate_series(1, 2) i;
insert into parent_student_links (parent_id, student_id)
  values (pg_temp.u('eltern10@example.test'), pg_temp.u('k10_1@students.invalid'));
insert into products (id, key, title) values (pg_temp.f('product'), 'test_produkt_zehn', '{"de": "[TEST] Produkt Zehn"}');

-- Grundfunktionen ----------------------------------------------------------------------------
insert into f select 'n1', private.notify_user(pg_temp.u('eltern10@example.test'), 'admin_notice',
  '{"title": "[TEST] Hinweis"}', '/notifications', 'test:1');
select isnt(pg_temp.f('n1'), null, 'Hinweis angelegt');
select is(private.notify_user(pg_temp.u('eltern10@example.test'), 'admin_notice', '{}', '/notifications', 'test:1'),
  null, 'Doppelter Hinweis wird ignoriert');
select throws_ok($$ insert into notifications (user_id, kind, link) values (tests.user_id('eltern10@example.test'),
  'admin_notice', 'https://fremd.example') $$, '23514', null, 'Nur interne Links');

select tests.authenticate_as('eltern10@example.test');
select is((select count(*)::int from my_notifications()), 1, 'Eigene Hinweise sichtbar');
select is(notification_unread_count(), 1, 'Ungelesen gezählt');
select throws_ok($$ select count(*) from notifications $$, '42501', null, 'Kein direkter Tabellenzugriff');

select tests.authenticate_as('lehrer10@example.test');
select is((select count(*)::int from my_notifications()), 0, 'Fremde Hinweise unsichtbar');
select is(mark_notifications_read(array[pg_temp.f('n1')]), 0, 'Fremde Hinweise nicht als gelesen markierbar');

select tests.authenticate_as('eltern10@example.test');
select is(mark_notifications_read(), 1, 'Alle als gelesen markieren');
select is(notification_unread_count(), 0, 'Danach nichts ungelesen');

-- Einstellungen: E-Mail/Push nur für bestätigte Erwachsenenkonten außerhalb der Demo -------------
select throws_ok($$ select set_notification_setting('events', true, true, false) $$, '42501', null,
  'E-Mail erst mit bestätigter Adresse');
select is(my_notification_settings() ->> 'email_allowed', 'false', 'Ohne Bestätigung kein E-Mail-Versand');
select tests.clear_authentication();
update auth.users set email_confirmed_at = now() where email = 'eltern10@example.test';
select tests.authenticate_as('eltern10@example.test');
select is(my_notification_settings() ->> 'email_allowed', 'true', 'Bestätigt: E-Mail möglich');
select throws_ok($$ select set_notification_setting('unbekannt', true, false, false) $$, '22023', null,
  'Nur bekannte Kategorien');
select lives_ok($$ select set_notification_setting('admin', false, false, false) $$, 'Verwaltung speicherbar');
select is((select (c ->> 'in_app')::boolean from jsonb_array_elements(my_notification_settings() -> 'categories') c
            where c ->> 'category' = 'admin'), true, 'Mitteilungen der Verwaltung bleiben in der App');
select throws_ok($$ select save_push_subscription('http://push.example.test/x', repeat('a', 40), repeat('b', 16)) $$,
  '22023', null, 'Push-Endpunkt nur https');
select lives_ok($$ select save_push_subscription('https://push.example.test/geraet1', repeat('a', 40), repeat('b', 16)) $$,
  'Push-Gerät gespeichert');
select is((my_notification_settings() ->> 'push_devices')::int, 1, 'Ein Gerät registriert');
select throws_ok($$ select count(*) from push_subscriptions $$, '42501', null, 'Push-Abos nicht direkt lesbar');
select lives_ok($$ select set_notification_setting('events', true, true, true) $$, 'E-Mail und Push für Termine');

select tests.authenticate_as('k10_1@students.invalid');
select throws_ok($$ select set_notification_setting('events', true, true, false) $$, '42501', null,
  'Schüler:innen erhalten keine E-Mails');
select throws_ok($$ select save_push_subscription('https://push.example.test/kind', repeat('a', 40), repeat('b', 16)) $$,
  '42501', null, 'Schüler:innen erhalten keinen Push');
select lives_ok($$ select set_notification_setting('learning', false, false, false) $$,
  'Schüler:innen können In-App-Hinweise abschalten');

select tests.authenticate_as('demo10@example.test');
select throws_ok($$ select set_notification_setting('events', true, true, false) $$, '42501', null,
  'Demo-Konten erhalten keine E-Mails');

select tests.clear_authentication();
select is(private.notify_user(pg_temp.u('k10_1@students.invalid'), 'module_available', '{}', '/programs', 'test:m'),
  null, 'Abgeschaltete Kategorie erzeugt keinen Hinweis');

-- Versand (nur Service-Rolle) --------------------------------------------------------------------
insert into f select 'n2', private.notify_user(pg_temp.u('eltern10@example.test'), 'event_published',
  '{"title": "[TEST] Termin"}', '/events', 'test:2');
select is((select count(*)::int from private.delivery_queue where notification_id = pg_temp.f('n2')), 2,
  'E-Mail und Push in der Warteschlange');

select tests.authenticate_as('eltern10@example.test');
select throws_ok($$ select * from claim_deliveries('email') $$, '42501', null, 'Versand nur durch den Server');
select tests.authenticate_as_anon();
select throws_ok($$ select * from my_notifications() $$, '42501', null, 'Anonym kein Zugriff');

select tests.authenticate_as_service();
select is((select email from claim_deliveries('email')), 'eltern10@example.test', 'E-Mail-Eintrag reserviert');
select is((select count(*)::int from claim_deliveries('email')), 0, 'Reservierte Einträge nicht doppelt');
select is((select count(*)::int from push_targets(pg_temp.u('eltern10@example.test'))), 1, 'Push-Ziele für den Server');
select tests.clear_authentication();
select lives_ok($$ select finish_delivery((select id from private.delivery_queue
  where notification_id = pg_temp.f('n2') and channel = 'email'), true) $$, 'Versand abgeschlossen');
select is((select status from private.delivery_queue where notification_id = pg_temp.f('n2') and channel = 'email'),
  'sent', 'Status „gesendet“');

insert into f select 'n3', private.notify_user(pg_temp.u('eltern10@example.test'), 'event_published', '{}', '/events', 'test:3');
select tests.authenticate_as('eltern10@example.test');
select lives_ok($$ select set_notification_setting('events', true, false, true) $$, 'E-Mail abbestellt');
select tests.authenticate_as_service();
select is((select count(*)::int from claim_deliveries('email')), 0, 'Abbestellte E-Mails werden nicht versendet');
select tests.clear_authentication();
select is((select status from private.delivery_queue where notification_id = pg_temp.f('n3') and channel = 'email'),
  'skipped', 'Übersprungen');

-- Auslöser -------------------------------------------------------------------------------------
insert into conversations (id, kind, school_id, title)
  values (pg_temp.f('conv'), 'group', pg_temp.f('school'), '[TEST] Kollegium');
insert into conversation_members (conversation_id, user_id) values
  (pg_temp.f('conv'), pg_temp.u('lehrer10@example.test')), (pg_temp.f('conv'), pg_temp.u('kollege10@example.test'));
insert into messages (conversation_id, sender_id, body)
  values (pg_temp.f('conv'), pg_temp.u('lehrer10@example.test'), 'Vertraulicher Inhalt'),
         (pg_temp.f('conv'), pg_temp.u('lehrer10@example.test'), 'Noch eine Nachricht');
select is(pg_temp.notes('kollege10@example.test', 'message'), 1, 'Ein Nachrichtenhinweis je Unterhaltung und Tag');
select is(pg_temp.notes('lehrer10@example.test', 'message'), 0, 'Kein Hinweis an Absender:in');
select is((select params from notifications where user_id = pg_temp.u('kollege10@example.test') and kind = 'message'),
  '{}'::jsonb, 'Nachrichtenhinweis ohne Inhalt');

insert into projects (id, school_id, title, created_by)
  values (pg_temp.f('project'), pg_temp.f('school'), '[TEST] Schulgarten', pg_temp.u('lehrer10@example.test'));
insert into project_tasks (project_id, title, assignee_id)
  values (pg_temp.f('project'), 'Beete planen', pg_temp.u('k10_2@students.invalid'));
select is(pg_temp.notes('k10_2@students.invalid', 'project_task'), 1, 'Hinweis zur neuen Aufgabe');

insert into licenses (product_id, user_id, status, ends_at)
  values (pg_temp.f('product'), pg_temp.u('eltern10@example.test'), 'active', now() + interval '1 year');
select is(pg_temp.notes('eltern10@example.test', 'license_activated'), 1, 'Hinweis zur Lizenzaktivierung');

insert into licenses (id, product_id, school_id, status, ends_at, max_seats)
  values (gen_random_uuid(), pg_temp.f('product'), pg_temp.f('school'), 'active', now() + interval '1 year', 30);
insert into license_class_assignments (license_id, class_id)
  select id, pg_temp.f('class') from licenses where school_id = pg_temp.f('school');
select is(pg_temp.notes('k10_2@students.invalid', 'program_unlocked'), 1, 'Programmfreischaltung an die Klasse');
select is(pg_temp.notes('k10_1@students.invalid', 'program_unlocked'), 0, 'Abgeschaltete Lernhinweise bleiben aus');

select tests.authenticate_as('lehrer10@example.test');
insert into f select 'event', save_event(null, 'class', null, pg_temp.f('class'), array['student', 'parent'],
  'school_of_joy', '[TEST] Projekttag', null, 'Aula', null, now() + interval '2 days',
  now() + interval '2 days 2 hours', 'open', null, null);
select lives_ok($$ select set_event_status(pg_temp.f('event'), 'published') $$, 'Termin veröffentlicht');
select is(pg_temp.notes('k10_2@students.invalid', 'event_published'), 1, 'Klasse erhält Terminhinweis');
select is((select count(*)::int from pg_temp.keys('eltern10@example.test') k where k = 'event:' || pg_temp.f('event')), 1, 'Eltern des Kindes erhalten Terminhinweis');
select is(pg_temp.notes('kollege10@example.test', 'event_published'), 0, 'Außerhalb der Zielgruppe kein Hinweis');
select tests.authenticate_as('k10_2@students.invalid');
select lives_ok($$ select register_event(pg_temp.f('event'), 60) $$, 'Anmeldung');
select tests.authenticate_as('lehrer10@example.test');
select lives_ok($$ select set_event_status(pg_temp.f('event'), 'cancelled') $$, 'Termin abgesagt');
select is(pg_temp.notes('k10_2@students.invalid', 'event_cancelled'), 1, 'Angemeldete erhalten Absage');

insert into f select 'survey', save_survey(null, 'class', null, pg_temp.f('class'), array['student'], true,
  '[TEST] Kurze Umfrage', null, null, null, 'none', '[{"kind":"free_text","prompt":"?"}]');
select lives_ok($$ select set_survey_status(pg_temp.f('survey'), 'published') $$, 'Umfrage veröffentlicht');
select is(pg_temp.notes('k10_1@students.invalid', 'survey_open'), 1, 'Hinweis zur offenen Umfrage');

-- Mitteilungen der Verwaltung -----------------------------------------------------------------
select throws_ok($$ select send_admin_notice(array['parent'], null, 'Hallo', null) $$, '42501', null,
  'Lehrkräfte senden keine Verwaltungsmitteilungen');
select tests.authenticate_as('schuladmin10@example.test');
select throws_ok($$ select send_admin_notice(array['parent'], null, 'Hallo', null) $$, '42501', null,
  'Schuladministration nicht global');
select throws_ok($$ select send_admin_notice(array['private_participant'], pg_temp.f('school'), 'Hallo', null) $$,
  '22023', null, 'Schulmitteilung nicht an Private');
select is(send_admin_notice(array['parent'], pg_temp.f('school'), '[TEST] Elternabend', 'Bitte vormerken.'), 1,
  'Eltern der Schule erreicht');
select tests.authenticate_as('admin10@example.test');
select cmp_ok(send_admin_notice(array['parent'], null, '[TEST] Wartung', null), '>=', 1, 'Globale Mitteilung');
select is(pg_temp.notes('demo10@example.test', 'admin_notice'), 0, 'Demo-Konten erhalten keine echten Mitteilungen');

-- Kauf-Schnittstelle --------------------------------------------------------------------------
select tests.authenticate_as('lehrer10@example.test');
select throws_ok($$ select set_product_ref(pg_temp.f('product'), 'test-prod-10') $$, '42501', null,
  'Produktzuordnung nur Lizenzverwaltung');
select throws_ok($$ select * from purchase_event_log() $$, '42501', null, 'Protokoll nur Lizenzverwaltung');
select throws_ok($$ select ingest_purchase_event('test', 'x', 'purchase', 'p', 'o', null) $$, '42501', null,
  'Eingang nur durch den Server');
select is(claim_my_purchases(), 0, 'Nichts zu übernehmen');

select tests.authenticate_as('lizenz10@example.test');
select throws_ok($$ select set_product_ref(pg_temp.f('product'), 'mit leerzeichen') $$, '22023', null,
  'Ungültige Produktkennung');
select lives_ok($$ select set_product_ref(pg_temp.f('product'), 'test-prod-10') $$, 'Produkt zugeordnet');
select is((select product_ref from integration_products() where id = pg_temp.f('product')), 'test-prod-10',
  'Zuordnung sichtbar');

select tests.authenticate_as_service();
select is(ingest_purchase_event('test', 'ev-1', 'purchase', 'test-prod-10', 'order-1', 'kaeufer10@example.test') ->> 'status',
  'awaiting_account', 'Kauf wartet auf Konto');
select is(ingest_purchase_event('test', 'ev-1', 'purchase', 'test-prod-10', 'order-1', 'kaeufer10@example.test') ->> 'duplicate',
  'true', 'Doppeltes Ereignis erkannt');
select is(ingest_purchase_event('test', 'ev-x', 'purchase', 'unbekannt', 'order-x', 'kaeufer10@example.test') ->> 'status',
  'failed', 'Unbekanntes Produkt als Fehler');
select throws_ok($$ select ingest_purchase_event('test', 'ev-echt', 'purchase', 'test-prod-10', 'order-2',
  'person@gmail.com') $$, '23514', null, 'Testmodus nur mit fiktiven Adressen');
select is(ingest_purchase_event('test', 'ev-r0', 'refund', 'test-prod-10', 'order-unbekannt', null) ->> 'status',
  'failed', 'Rückerstattung ohne Lizenz als Fehler');

select tests.clear_authentication();
select tests.create_user('kaeufer10@example.test', 'parent');
select tests.authenticate_as('kaeufer10@example.test');
select is(claim_my_purchases(), 0, 'Ohne bestätigte Adresse keine Übernahme');
select tests.clear_authentication();
update auth.users set email_confirmed_at = now() where email = 'kaeufer10@example.test';
select tests.authenticate_as('kaeufer10@example.test');
select is(claim_my_purchases(), 1, 'Kauf nach Bestätigung übernommen');
select tests.clear_authentication();
select is((select status || '/' || source from licenses where user_id = pg_temp.u('kaeufer10@example.test')),
  'active/ablefy', 'Lizenz aus dem Kauf angelegt');
select is((select buyer_email from purchase_events where external_id = 'ev-1'), null, 'E-Mail nach Zuordnung entfernt');
select is(pg_temp.notes('kaeufer10@example.test', 'license_activated'), 1, 'Hinweis zur Freischaltung');

select tests.authenticate_as_service();
select is(ingest_purchase_event('test', 'ev-2', 'renewal', 'test-prod-10', 'order-1', null) ->> 'status', 'processed',
  'Verlängerung verarbeitet');
select tests.clear_authentication();
select is((select renewal_count from licenses where user_id = pg_temp.u('kaeufer10@example.test')), 1, 'Lizenz verlängert');
select tests.authenticate_as_service();
select is(ingest_purchase_event('test', 'ev-3', 'refund', 'test-prod-10', 'order-1', null) ->> 'status', 'processed',
  'Rückerstattung verarbeitet');
select tests.clear_authentication();
select is((select status from licenses where user_id = pg_temp.u('kaeufer10@example.test')), 'revoked',
  'Lizenz nach Rückerstattung beendet');

select tests.authenticate_as('lizenz10@example.test');
select is((select buyer from purchase_event_log() where external_id = 'ev-x'), 'k***@example.test',
  'E-Mail im Protokoll maskiert');
select lives_ok($$ select ignore_purchase_event((select id from purchase_event_log() where external_id = 'ev-x')) $$,
  'Fehler ignorieren');
select is((select status from purchase_event_log() where external_id = 'ev-x'), 'ignored', 'Status „ignoriert“');
select throws_ok($$ select count(*) from purchase_events $$, '42501', null, 'Kaufereignisse nicht direkt lesbar');

-- KI (standardmäßig aus) ----------------------------------------------------------------------
select tests.authenticate_as('eltern10@example.test');
select is(ai_chat_status(), false, 'Assistent standardmäßig aus');
select throws_ok($$ select ai_chat_begin() $$, '42501', null, 'Ohne Freischaltung keine Anfrage');

select tests.authenticate_as('admin10@example.test');
select throws_ok($$ select admin_set_setting('ai.chatbot', '{"enabled": true, "roles": ["student"]}') $$, '22023', null,
  'Schüler:innen nicht freischaltbar');
select throws_ok($$ select admin_set_setting('ai.chatbot', '{"enabled": true, "roles": [], "extra": 1}') $$, '22023', null,
  'Nur bekannte Felder');
select lives_ok($$ select admin_set_setting('ai.chatbot', '{"enabled": true, "roles": ["parent", "admin"]}') $$,
  'Assistent für Eltern und Verwaltung');
select is(ai_chat_status(), true, 'Verwaltung freigeschaltet');

select tests.authenticate_as('eltern10@example.test');
select lives_ok($$ select ai_chat_begin() $$, 'Eltern dürfen fragen');
select tests.authenticate_as('lehrer10@example.test');
select is(ai_chat_status(), false, 'Lehrkräfte nicht freigeschaltet');
select tests.authenticate_as('k10_1@students.invalid');
select is(ai_chat_status(), false, 'Schüler:innen nie freigeschaltet');

-- KI-Moderation: nur Hinweise, nur Beiträge Erwachsener
select tests.clear_authentication();
update f set id = (select id from community_groups where kind = 'school' and school_id = pg_temp.f('school')) where k = 'group';
insert into f values ('post_adult', gen_random_uuid());
insert into community_posts (id, group_id, author_id, category_key, body)
  values (pg_temp.f('post_adult'), pg_temp.f('group'), pg_temp.u('lehrer10@example.test'), 'exchange', 'Text Erwachsene');
insert into f values ('post_kid', gen_random_uuid());
insert into community_posts (id, group_id, author_id, category_key, body)
  values (pg_temp.f('post_kid'), pg_temp.f('group'), pg_temp.u('k10_1@students.invalid'), 'exchange', 'Text Kind');

select tests.authenticate_as_service();
select is((select count(*)::int from ai_moderation_target('post', pg_temp.f('post_adult'))), 0,
  'Ohne Freischaltung keine KI-Prüfung');
select tests.authenticate_as('admin10@example.test');
select lives_ok($$ select admin_set_setting('ai.moderation', '{"enabled": true}') $$, 'KI-Moderation eingeschaltet');
select tests.authenticate_as_service();
select is((select count(*)::int from ai_moderation_target('post', pg_temp.f('post_adult'))), 1, 'Erwachsenenbeitrag prüfbar');
select is((select count(*)::int from ai_moderation_target('post', pg_temp.f('post_kid'))), 0,
  'Schülertexte nie an KI-Anbieter');
select lives_ok($$ select record_ai_flags('post', pg_temp.f('post_adult'), array['spam']) $$, 'Hinweis gespeichert');
select tests.authenticate_as('lehrer10@example.test');
select throws_ok($$ select * from ai_moderation_target('post', pg_temp.f('post_adult')) $$, '42501', null,
  'Texte für KI nur über den Server');
select throws_ok($$ select * from ai_flags_for(array[pg_temp.f('post_adult')]) $$, '42501', null,
  'KI-Hinweise nur für Moderation');
select tests.authenticate_as('admin10@example.test');
select is((select categories from ai_flags_for(array[pg_temp.f('post_adult')])), array['spam'],
  'Moderation sieht nur Kategorien');
select is((select count(*)::int from ai_flag_queue()), 1, 'Prüfliste für die Moderation');
select is((select body from ai_flag_queue()), 'Text Erwachsene', 'Prüfliste ohne Namen, nur Text');
select lives_ok($$ select dismiss_ai_flag('post', pg_temp.f('post_adult')) $$, 'Hinweis erledigt');
select is((select count(*)::int from ai_flag_queue()), 0, 'Erledigte Hinweise verschwinden');
select tests.authenticate_as('lehrer10@example.test');
select throws_ok($$ select * from ai_flag_queue() $$, '42501', null, 'Prüfliste nur für Moderation');
select tests.clear_authentication();
select is((select status from community_posts where id = pg_temp.f('post_adult')), 'published',
  'Keine automatische Sanktion');

-- Zeitpläne ----------------------------------------------------------------------------------
select tests.authenticate_as('lehrer10@example.test');
select throws_ok($$ select run_scheduled_jobs() $$, '42501', null, 'Zeitpläne nur durch den Server');
select tests.authenticate_as_service();
select lives_ok($$ select run_scheduled_jobs() $$, 'Zeitpläne laufen');
select lives_ok($$ select cleanup_notifications() $$, 'Aufräumen läuft');

select * from finish();
rollback;
