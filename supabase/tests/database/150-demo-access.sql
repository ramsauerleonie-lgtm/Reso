-- Demo-Zugang: Schaukonten sind gemeinsam genutzt und dürfen nichts schreiben.
begin;
select plan(19);
set local search_path = public, extensions, tests;

select is((select count(*)::int from pg_class c join pg_namespace n on n.oid = c.relnamespace
            where n.nspname in ('public', 'private') and c.relkind in ('r', 'p')
              and not (n.nspname = 'private' and c.relname = 'rate_limits')
              and not exists (select 1 from pg_trigger g where g.tgrelid = c.oid
                                 and g.tgname = 'aa_block_showcase_writes' and g.tgenabled = 'O')), 0,
  'Schreibschutz liegt auf allen Tabellen');

select tests.create_user('schau15@students.invalid', null, 'schau15', true);
select tests.create_user('demo15@students.invalid', null, 'demo15', true);
select tests.create_user('echt15@students.invalid', null, 'echt15', false);
select throws_ok($$ insert into private.demo_showcase values ('student', tests.user_id('echt15@students.invalid')) $$,
  '23514', null, 'Echte Konten können kein Schaukonto sein');
select throws_ok($$ insert into private.demo_showcase values ('teacher', tests.user_id('schau15@students.invalid')) $$,
  '23514', null, 'Rolle muss passen');
select lives_ok($$ insert into private.demo_showcase values ('student', tests.user_id('schau15@students.invalid')) $$,
  'Demo-Konto wird Schaukonto');

select tests.authenticate_as('schau15@students.invalid');
select is(is_demo_showcase(), true, 'Schaukonto wird erkannt');
select throws_ok($$ insert into checkins (energy) values (3) $$, 'RS451', null, 'Kein Check-in');
select throws_ok($$ insert into personal_goals (title) values ('Ziel') $$, 'RS451', null, 'Kein Ziel');
select throws_ok($$ update profiles set display_name = 'Neu' where id = auth.uid() $$, 'RS451', null, 'Profil unveränderlich');
select throws_ok($$ select demo_showcase_login('student') $$, '42501', null, 'Anmeldeadresse nur für den Server');
select throws_ok($$ select * from private.demo_showcase $$, '42501', null, 'Liste der Schaukonten nicht lesbar');

select tests.authenticate_as('demo15@students.invalid');
select is(is_demo_showcase(), false, 'Übriges Demo-Konto ist kein Schaukonto');
select lives_ok($$ insert into checkins (energy) values (3) $$, 'Übrige Demo-Konten schreiben weiter');
select tests.authenticate_as('echt15@students.invalid');
select lives_ok($$ insert into checkins (energy) values (3) $$, 'Echte Konten schreiben weiter');
select tests.authenticate_as_anon();
select throws_ok($$ select is_demo_showcase() $$, '42501', null, 'Ohne Anmeldung kein Aufruf');

select tests.authenticate_as_service();
select is(demo_showcase_login('student'), 'schau15@students.invalid', 'Server erhält die Anmeldeadresse');
select is(demo_showcase_login('super_admin'), null, 'Keine Verwaltungsrolle in der Demo');

-- Lehrkraft-Schaukonto: auch SECURITY-DEFINER-Wege gesperrt
select tests.clear_authentication();
insert into private.demo_showcase values ('teacher', '00000000-0000-4000-a000-000000000001');
update public.profiles set onboarding_completed_at = now() where id = '00000000-0000-4000-a000-000000000001';
select tests.authenticate_as('demo.lehrkraft@demo.reso.invalid');
select is((can_add_students('00000000-0000-4000-c000-000000000001') ->> 'ok')::boolean, false, 'Keine Schülerkonten anlegen');
select throws_ok($$ select create_class_join_code('00000000-0000-4000-c000-000000000001') $$, 'RS451', null, 'Kein Klassencode');
select tests.clear_authentication();
select is((select count(*)::int from checkins where user_id = tests.user_id('schau15@students.invalid')), 0,
  'Nichts gespeichert');

select * from finish();
rollback;
