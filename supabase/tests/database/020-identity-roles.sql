-- Konten, Profile, Rollen: keine Selbstvergabe von Rollen.
begin;
select plan(25);

select tests.create_user('eltern@example.test', 'parent');
select tests.create_user('privat@example.test', 'private_participant');
select tests.create_user('wunsch-lehrkraft@example.test', 'teacher');
select tests.create_user('wunsch-admin@example.test', 'super_admin');
select tests.create_user('schueler@students.invalid', null, 'mia.sonne');
select tests.create_user('chefin@example.test');
select tests.grant_role(tests.user_id('chefin@example.test'), 'super_admin');
select tests.create_user('support@example.test');
select tests.grant_role(tests.user_id('support@example.test'), 'support');
select tests.create_user('demo-eltern@example.test', 'parent', null, true);

-- Registrierung ------------------------------------------------------------
select is((select array_agg(role_key) from user_roles where user_id = tests.user_id('eltern@example.test')),
  array['parent'], 'Registrierung als Elternteil vergibt die Rolle parent');
select is((select array_agg(role_key) from user_roles where user_id = tests.user_id('privat@example.test')),
  array['private_participant'], 'Registrierung als Privatperson vergibt private_participant');
select is((select count(*)::int from user_roles where user_id = tests.user_id('wunsch-lehrkraft@example.test')),
  0, 'Lehrkraft-Rolle kann bei der Registrierung nicht selbst gewählt werden');
select is((select count(*)::int from user_roles where user_id = tests.user_id('wunsch-admin@example.test')),
  0, 'Admin-Rolle kann bei der Registrierung nicht selbst gewählt werden');
select is((select account_kind || ':' || username from profiles where id = tests.user_id('schueler@students.invalid')),
  'student:mia.sonne', 'Schülerkonto (serverseitig angelegt) erhält Kontotyp und Benutzernamen');
select is((select array_agg(role_key) from user_roles where user_id = tests.user_id('schueler@students.invalid')),
  array['student'], 'Schülerkonto erhält die Rolle student');
select ok((select is_demo from profiles where id = tests.user_id('demo-eltern@example.test')),
  'Demo-Kennzeichen wird aus den App-Metadaten übernommen');

-- Selbstverwaltung -----------------------------------------------------------
select tests.authenticate_as('eltern@example.test');

select throws_ok($$ insert into user_roles (user_id, role_key) values (auth.uid(), 'super_admin') $$,
  '42501', null, 'Eigene Rolle kann nicht eingefügt werden');
select throws_ok($$ update profiles set account_kind = 'student' where id = auth.uid() $$,
  '42501', null, 'Kontotyp ist nicht selbst änderbar');
select throws_ok($$ update profiles set is_demo = true where id = auth.uid() $$,
  '42501', null, 'Demo-Kennzeichen ist nicht selbst änderbar');
select lives_ok($$ update profiles set display_name = 'Kim', locale = 'en' where id = auth.uid() $$,
  'Anzeigename und Sprache sind selbst änderbar');
select is((select count(*)::int from profiles), 1, 'Elternteil ohne Verknüpfung sieht nur das eigene Profil');
select is((select count(*)::int from user_roles), 1, 'Nur eigene Rollen sichtbar');
select throws_ok($$ select admin_grant_role(auth.uid(), 'super_admin') $$,
  '42501', null, 'Ohne Berechtigung keine Rollenvergabe über RPC');

select lives_ok($$ insert into user_goals (user_id, goal_key)
  select auth.uid(), g from unnest(array['inner_calm', 'energy', 'connection', 'learning']) g $$, 'Bis zu 4 Ziele speicherbar');
select throws_ok($$ insert into user_goals (user_id, goal_key) values (auth.uid(), 'confidence') $$,
  '23514', 'at most 4 goals', 'Mehr als 4 Ziele werden abgelehnt');
select throws_ok($$ update user_preferences set sharing_mode = 'share_with_teacher' where user_id = auth.uid() $$,
  '23514', null, 'Automatisches Teilen mit Lehrkräften ist nicht möglich');

-- Einstellungen fremder Konten sind unsichtbar
select is((select count(*)::int from user_preferences), 1, 'Nur eigene Einstellungen sichtbar');
update user_preferences set theme = 'dark' where user_id = tests.user_id('privat@example.test');
select tests.clear_authentication();
select is((select theme from user_preferences where user_id = tests.user_id('privat@example.test')),
  'system', 'Fremde Einstellungen können nicht geändert werden');

-- Administration -------------------------------------------------------------
select tests.authenticate_as('chefin@example.test');
select lives_ok($$ select admin_grant_role(tests.user_id('wunsch-lehrkraft@example.test'), 'teacher') $$,
  'Super-Admin kann die Lehrkraft-Rolle vergeben');
select throws_ok($$ select admin_grant_role(auth.uid(), 'content_manager') $$,
  '42501', null, 'Auch Admins können die eigenen Rollen nicht ändern');
select throws_ok($$ select admin_grant_role(tests.user_id('schueler@students.invalid'), 'teacher') $$,
  '42501', null, 'Schülerkonten erhalten keine weiteren Rollen');
select throws_ok($$ select admin_grant_role(tests.user_id('demo-eltern@example.test'), 'support') $$,
  '42501', null, 'Demo-Konten erhalten keine Admin-Rollen');
select ok(exists (select 1 from audit_logs where action = 'roles.grant'), 'Rollenvergabe wird protokolliert');

select tests.authenticate_as('support@example.test');
select is((select count(*)::int from audit_logs), 0, 'Support ohne audit.read sieht kein Audit-Protokoll');

select * from finish();
rollback;
