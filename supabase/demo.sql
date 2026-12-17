-- =============================================================================
-- RESO – Beispieldaten für den Demo-Zugang (/demo). AUSSCHLIESSLICH FIKTIV.
-- Voraussetzung: alle Migrationen und supabase/seed.sql sind eingespielt.
-- Kann beliebig oft ausgeführt werden (setzt die Beispieldaten zurück).
-- Im Supabase-Testprojekt: SQL Editor → Inhalt einfügen → Run.
-- =============================================================================
begin;

do $$
begin
  if not exists (select 1 from public.schools where id = '00000000-0000-4000-b000-000000000001' and is_demo) then
    raise exception 'Demo-Schule fehlt – zuerst supabase/seed.sql einspielen (nur Testumgebung).';
  end if;
end $$;

-- Weitere fiktive Konten (ohne Passwort, keine direkte Anmeldung möglich).
insert into auth.users (id, email, email_confirmed_at, raw_app_meta_data, raw_user_meta_data) values
  ('00000000-0000-4000-a000-000000000005', 'demo.privat@demo.reso.invalid', now(),
   '{"is_demo": true}', '{"display_name": "Robin [DEMO]", "signup_role": "private_participant"}'),
  ('00000000-0000-4000-a000-000000000006', 'demo.clara@students.reso.invalid', now(),
   '{"is_demo": true, "account_kind": "student", "username": "demo.clara"}', '{"display_name": "Clara [DEMO]"}'),
  ('00000000-0000-4000-a000-000000000007', 'demo.david@students.reso.invalid', now(),
   '{"is_demo": true, "account_kind": "student", "username": "demo.david"}', '{"display_name": "David [DEMO]"}'),
  ('00000000-0000-4000-a000-000000000008', 'demo.emil@students.reso.invalid', now(),
   '{"is_demo": true, "account_kind": "student", "username": "demo.emil"}', '{"display_name": "Emil [DEMO]"}')
on conflict (id) do nothing;

-- Echtes Supabase-Auth erwartet leere Zeichenketten statt NULL (siehe seed.sql).
do $$
begin
  if exists (select 1 from information_schema.columns
              where table_schema = 'auth' and table_name = 'users' and column_name = 'confirmation_token') then
    update auth.users set
      instance_id = coalesce(instance_id, '00000000-0000-0000-0000-000000000000'),
      aud = coalesce(aud, 'authenticated'), role = coalesce(role, 'authenticated'),
      confirmation_token = coalesce(confirmation_token, ''), recovery_token = coalesce(recovery_token, ''),
      email_change_token_new = coalesce(email_change_token_new, ''), email_change = coalesce(email_change, ''),
      email_change_token_current = coalesce(email_change_token_current, ''),
      phone_change = coalesce(phone_change, ''), phone_change_token = coalesce(phone_change_token, ''),
      reauthentication_token = coalesce(reauthentication_token, ''),
      created_at = coalesce(created_at, now()), updated_at = coalesce(updated_at, now())
    where id::text like '00000000-0000-4000-a000-00000000000%';
  end if;
end $$;
update auth.users set email_confirmed_at = coalesce(email_confirmed_at, now())
 where id in ('00000000-0000-4000-a000-000000000001', '00000000-0000-4000-a000-000000000002',
              '00000000-0000-4000-a000-000000000004');

update public.profiles set onboarding_completed_at = coalesce(onboarding_completed_at, now())
 where is_demo and id::text like '00000000-0000-4000-a000-00000000000%'
   and id <> '00000000-0000-4000-a000-000000000003';

insert into public.school_memberships (school_id, user_id, member_role)
select '00000000-0000-4000-b000-000000000001', p.id, 'student' from public.profiles p
 where p.username in ('demo.clara', 'demo.david', 'demo.emil')
on conflict do nothing;
insert into public.class_memberships (class_id, student_id, status, decided_at, decided_by)
select '00000000-0000-4000-c000-000000000001', p.id, 'active', now(), '00000000-0000-4000-a000-000000000001'
  from public.profiles p where p.username in ('demo.clara', 'demo.david', 'demo.emil')
on conflict do nothing;

insert into public.licenses (id, product_id, user_id, status, starts_at, ends_at, duration_months,
                             source, purchase_reference, is_demo)
select '00000000-0000-4000-d000-000000000005', p.id, '00000000-0000-4000-a000-000000000005', 'active',
       now() - interval '65 days', now() + interval '10 months', 12, 'manual', 'DEMO-PRIVAT', true
  from public.products p where p.key = 'school_of_joy_de'
on conflict (id) do nothing;

-- Lernfortschritt: (Konto, Inhalt, vor wie vielen Tagen abgeschlossen)
create temporary table demo_progress (user_id uuid, content_id uuid, days integer) on commit drop;
insert into demo_progress
select ('00000000-0000-4000-a000-00000000000' || v.u)::uuid, ('00000000-0000-4000-f000-000000000' || v.c)::uuid, v.d
  from (values
    (2, '101', 16), (2, '102', 15), (2, '103', 9), (2, '104', 8), (2, '105', 8), (2, '201', 1), (2, '202', 0),
    (5, '101', 12), (5, '102', 6), (5, '103', 2), (5, '104', 1),
    (6, '101', 14), (6, '102', 13), (6, '103', 10), (6, '104', 7), (6, '201', 4), (6, '202', 3),
    (7, '101', 11), (7, '102', 5),
    (8, '101', 3)) as v (u, c, d);
delete from public.learning_events where user_id in (select user_id from demo_progress);
delete from public.user_progress where user_id in (select user_id from demo_progress);
insert into public.user_progress (user_id, content_id, status, started_at, completed_at)
select user_id, content_id, 'completed', now() - make_interval(days => days, mins => 20), now() - make_interval(days => days)
  from demo_progress;
insert into public.learning_events (user_id, content_id, kind, occurred_at)
select user_id, content_id, 'completed', now() - make_interval(days => days) from demo_progress;

-- Persönliche Entwicklung der fiktiven Lernenden (Check-ins nur mit Zahlen, keine Texte).
delete from public.checkins where user_id in ('00000000-0000-4000-a000-000000000002', '00000000-0000-4000-a000-000000000005');
insert into public.checkins (user_id, energy, calm, connection, confidence, topics, created_at)
select u.id::uuid, v.e, v.c, v.n, v.z, v.t::text[], now() - make_interval(days => v.d)
  from (values ('00000000-0000-4000-a000-000000000002'), ('00000000-0000-4000-a000-000000000005')) as u (id)
  cross join (values
    (3, 2, 4, 3, '{school}', 12), (4, 3, 4, 3, '{friends}', 9), (2, 3, 3, 3, '{school,self}', 6),
    (4, 4, 5, 4, '{family}', 4), (3, 4, 4, 4, '{self}', 2), (4, 3, 4, 5, '{friends}', 1)) as v (e, c, n, z, t, d);

delete from public.personal_goals where user_id = '00000000-0000-4000-a000-000000000002';
insert into public.personal_goals (id, user_id, title, status) values
  ('00000000-0000-4000-9000-000000000001', '00000000-0000-4000-a000-000000000002', '[DEMO] Jeden Tag eine kleine Pause', 'active');
insert into public.goal_steps (goal_id, user_id, label, position, done_at) values
  ('00000000-0000-4000-9000-000000000001', '00000000-0000-4000-a000-000000000002', '[DEMO] Ruhigen Platz finden', 0, now()),
  ('00000000-0000-4000-9000-000000000001', '00000000-0000-4000-a000-000000000002', '[DEMO] Eine Woche ausprobieren', 1, null);
insert into public.personal_traits (user_id, kind, label) values
  ('00000000-0000-4000-a000-000000000002', 'strength', '[DEMO] Zuhören'),
  ('00000000-0000-4000-a000-000000000002', 'interest', '[DEMO] Musik')
on conflict do nothing;

-- Klassenraum
insert into public.community_posts (id, group_id, author_id, category_key, body, status, published_at, created_at)
select v.id::uuid, g.id, v.author::uuid, v.cat, v.body, 'published',
       now() - make_interval(days => v.d), now() - make_interval(days => v.d)
  from public.community_groups g
  cross join (values
    ('00000000-0000-4000-9100-000000000001', '00000000-0000-4000-a000-000000000001', 'exchange',
     '[DEMO] Willkommen im Klassenraum! Hier ist Platz für Austausch und Fragen.', 10),
    ('00000000-0000-4000-9100-000000000002', '00000000-0000-4000-a000-000000000006', 'motivation',
     '[DEMO] Die Audioübung hat mir heute gutgetan.', 4),
    ('00000000-0000-4000-9100-000000000003', '00000000-0000-4000-a000-000000000002', 'question',
     '[DEMO] Wer macht bei der Gruppenaufgabe mit?', 1)) as v (id, author, cat, body, d)
 where g.class_id = '00000000-0000-4000-c000-000000000001'
on conflict (id) do nothing;
insert into public.community_comments (id, post_id, author_id, body, status, created_at) values
  ('00000000-0000-4000-9200-000000000001', '00000000-0000-4000-9100-000000000003',
   '00000000-0000-4000-a000-000000000007', '[DEMO] Ich bin dabei!', 'published', now() - interval '20 hours')
on conflict (id) do nothing;

-- Schaukonten: ab hier für Besucher:innen freigegeben und nur noch lesend.
insert into private.demo_showcase (role_key, user_id) values
  ('teacher', '00000000-0000-4000-a000-000000000001'),
  ('student', '00000000-0000-4000-a000-000000000002'),
  ('parent', '00000000-0000-4000-a000-000000000004'),
  ('private_participant', '00000000-0000-4000-a000-000000000005')
on conflict (role_key) do update set user_id = excluded.user_id;

commit;
