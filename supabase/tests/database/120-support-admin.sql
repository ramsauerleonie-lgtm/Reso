-- Phase 9: Support-Tickets, Benutzerverwaltung (Stammdaten), Kennzahlen, App-Einstellungen.
begin;
select plan(41);

select tests.create_user('sup_staff@example.test');
select tests.grant_role(tests.user_id('sup_staff@example.test'), 'support');
select tests.create_user('sup_super@example.test');
select tests.grant_role(tests.user_id('sup_super@example.test'), 'super_admin');
select tests.create_user('sup_mod@example.test');
select tests.grant_role(tests.user_id('sup_mod@example.test'), 'moderator');
select tests.create_user('sup_eltern@example.test', 'parent');
select tests.create_user('sup_andere@example.test', 'parent');
select tests.create_user('sup_kind@students.invalid', null, 'sup.kind');

create temp table f (k text primary key, id uuid);
grant select, insert, update on f to authenticated, service_role, anon;
create function pg_temp.f(p text) returns uuid language sql stable as $$ select id from f where k = p $$;
create function pg_temp.u(p text) returns uuid language sql stable as $$ select tests.user_id(p) $$;

-- Tickets anlegen ------------------------------------------------------------------------
select tests.authenticate_as_anon();
select throws_ok($$ select create_support_ticket('other', 'Hallo', 'Text') $$, '42501', null, 'anon ohne Support');

select tests.authenticate_as('sup_eltern@example.test');
select throws_ok($$ select create_support_ticket('unknown', 'Betreff', 'Text') $$, '22023', null, 'Thema geprüft');
select throws_ok($$ select create_support_ticket('other', 'ab', 'Text') $$, '22023', null, 'Betreff mind. 3 Zeichen');
insert into f select 'ticket', create_support_ticket('access', '[TEST] Code geht nicht', '[TEST] Beschreibung');
select is((select count(*)::int from my_support_tickets()), 1, 'Eigenes Ticket sichtbar');
select throws_ok($$ select count(*) from support_tickets $$, '42501', null, 'Kein direkter Tabellenzugriff');
select is(support_ticket_detail(pg_temp.f('ticket')) ->> 'priority', null, 'Priorität nur für Support');
select is(support_ticket_detail(pg_temp.f('ticket')) -> 'requester', 'null'::jsonb, 'Keine Stammdaten an Anfragende');
select throws_ok($$ select add_support_message(pg_temp.f('ticket'), 'x', true) $$, '42501', null,
  'Interne Notizen nur Support');
insert into f select 'att', (create_support_attachment(pg_temp.f('ticket'), 'application/pdf', 1000, 'beleg.pdf') ->> 'id')::uuid;
select throws_ok($$ select create_support_attachment(pg_temp.f('ticket'), 'image/gif', 1000, 'x.gif') $$, '22023', null,
  'Nur Bild/PDF');
select throws_ok($$ select create_support_attachment(pg_temp.f('ticket'), 'image/png', 6000000, 'x.png') $$, '22023', null,
  'Höchstens 5 MB');
select is((select count(*)::int from support_attachment_path(pg_temp.f('att'))), 0, 'Unfertiger Anhang nicht abrufbar');
select lives_ok($$ select support_attachment_ready(pg_temp.f('att')) $$, 'Anhang bestätigen');
select is((select count(*)::int from support_attachment_path(pg_temp.f('att'))), 1, 'Eigener Anhang abrufbar');

select tests.authenticate_as('sup_andere@example.test');
select throws_ok($$ select support_ticket_detail(pg_temp.f('ticket')) $$, '42501', null, 'Fremdes Ticket unsichtbar');
select is((select count(*)::int from support_attachment_path(pg_temp.f('att'))), 0, 'Fremder Anhang unsichtbar');
select throws_ok($$ select add_support_message(pg_temp.f('ticket'), 'x') $$, '42501', null, 'Fremdes Ticket nicht beantwortbar');
select throws_ok($$ select support_queue() $$, '42501', null, 'Warteschlange nur für Support');

select tests.authenticate_as('sup_kind@students.invalid');
insert into f select 'kid_ticket', create_support_ticket('technical', '[TEST] Video lädt nicht', '[TEST] Hilfe');
select throws_ok($$ select create_support_attachment(pg_temp.f('kid_ticket'), 'image/png', 1000, 'foto.png') $$, '42501',
  null, 'Schüler:innen dürfen keine Anhänge hochladen');

select tests.authenticate_as('sup_mod@example.test');
select throws_ok($$ select support_queue() $$, '42501', null, 'Moderation ohne Support-Recht');

-- Support bearbeitet ---------------------------------------------------------------------------
select tests.authenticate_as('sup_staff@example.test');
select is((select count(*)::int from support_queue()), 2, 'Support sieht offene Tickets');
select is(support_ticket_detail(pg_temp.f('ticket')) -> 'requester' ->> 'account_kind', 'adult', 'Stammdaten für Support');
select lives_ok($$ select add_support_message(pg_temp.f('ticket'), '[TEST] interne Notiz', true) $$, 'Interne Notiz');
select lives_ok($$ select add_support_message(pg_temp.f('ticket'), '[TEST] Antwort') $$, 'Antwort');
select is((select status from support_queue(null) where id = pg_temp.f('ticket')), 'waiting', 'Antwort setzt „wartet“');
select is((select count(*)::int from support_attachment_path(pg_temp.f('att'))), 1, 'Support öffnet Anhang');
select throws_ok($$ select update_support_ticket(pg_temp.f('ticket'), 'closed', 'high', pg_temp.u('sup_eltern@example.test')) $$,
  '22023', null, 'Zuständig nur Support-Personen');
select lives_ok($$ select update_support_ticket(pg_temp.f('ticket'), 'in_progress', 'high', auth.uid()) $$, 'Zuweisen');
select is((select count(*)::int from support_queue(null, true)), 1, 'Meine Tickets');

select tests.authenticate_as('sup_eltern@example.test');
select is(jsonb_array_length(support_ticket_detail(pg_temp.f('ticket')) -> 'messages'), 2,
  'Anfragende sehen keine internen Notizen');
select ok(position('interne Notiz' in support_ticket_detail(pg_temp.f('ticket'))::text) = 0, 'Notiztext nicht enthalten');

-- Benutzerverwaltung ------------------------------------------------------------------------------
select tests.authenticate_as('sup_eltern@example.test');
select throws_ok($$ select * from admin_search_users('sup') $$, '42501', null, 'Nur mit users.read');
select tests.authenticate_as('sup_staff@example.test');
select ok((select count(*)::int from admin_search_users('sup.kind')) = 1, 'Suche nach Benutzername');
select ok((select count(*)::int from admin_search_users('sup_eltern@example.test')) = 1, 'Suche nach exakter E-Mail');
select is(admin_user_detail(pg_temp.u('sup_kind@students.invalid')) ->> 'email', null, 'Keine E-Mail bei Schülerkonten');
select throws_ok($$ select admin_set_account_access(pg_temp.u('sup_eltern@example.test'), false, 'Test') $$, '42501', null,
  'Support sperrt keine Konten');
select tests.authenticate_as('sup_super@example.test');
select throws_ok($$ select admin_set_account_access(auth.uid(), false, 'Test') $$, '42501', null, 'Eigenes Konto nicht sperrbar');
select lives_ok($$ select admin_set_account_access(pg_temp.u('sup_andere@example.test'), false, '[TEST] Missbrauch') $$,
  'Super-Admin sperrt mit Begründung');
select ok((admin_stats() ->> 'tickets_open')::int >= 1, 'Kennzahlen');

-- Einstellungen -----------------------------------------------------------------------------------
select throws_ok($$ select admin_set_setting('learning.weekly_goal', '0') $$, '22023', null, 'Wochenziel geprüft');
select throws_ok($$ select admin_set_setting('community.rules_version', '"x"') $$, '22023', null, 'Nur freigegebene Schlüssel');
select lives_ok($$ select admin_set_setting('learning.weekly_goal', '6') $$, 'Wochenziel ändern');

select * from finish();
rollback;
