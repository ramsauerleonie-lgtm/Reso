-- =============================================================================
-- RESO – QA-Konten für den lokalen Test-Server. AUSSCHLIESSLICH FIKTIV.
-- Niemals in Produktion einspielen. Passwort aller Erwachsenenkonten: :'qa_password'
-- Schüler:innen: PIN 482916 (Passwort wird wie in der App aus Pepper + ID + PIN abgeleitet).
-- =============================================================================
alter table auth.users add column if not exists banned_until timestamptz;

create function pg_temp.student_pw(p_id uuid, p_pin text, p_pepper text) returns text language sql as $$
  select rtrim(translate(encode(extensions.hmac('student:' || p_id || ':' || p_pin, p_pepper, 'sha256'), 'base64'),
                         '+/', '-_'), '=')
$$;

-- Demo-Konten aus dem Seed anmeldbar machen
update auth.users set email_confirmed_at = now(),
       encrypted_password = extensions.crypt(:'qa_password', extensions.gen_salt('bf', 4))
 where id in ('00000000-0000-4000-a000-000000000001', '00000000-0000-4000-a000-000000000004');
update auth.users set email_confirmed_at = now(),
       encrypted_password = extensions.crypt(pg_temp.student_pw(id, '482916', :'pepper'), extensions.gen_salt('bf', 4))
 where id in ('00000000-0000-4000-a000-000000000002', '00000000-0000-4000-a000-000000000003');
insert into public.user_roles (user_id, role_key)
select '00000000-0000-4000-a000-000000000004', 'parent'
 where not exists (select 1 from public.user_roles where user_id = '00000000-0000-4000-a000-000000000004' and role_key = 'parent');

-- Nicht-Demo-Welt: QA-Schule mit Lehrkraft, Schüler:in, Schuladmin
insert into public.schools (id, name, country, city, school_type, is_demo)
values ('00000000-0000-4000-b000-0000000000a1', 'QA-Schule Nord [TEST]', 'AT', 'Teststadt [TEST]', 'secondary', false);

insert into auth.users (id, email, email_confirmed_at, encrypted_password, raw_app_meta_data, raw_user_meta_data) values
  ('00000000-0000-4000-a000-0000000000a1', 'super@qa.reso.invalid', now(), extensions.crypt(:'qa_password', extensions.gen_salt('bf', 4)), '{}', '{"display_name": "QA Super-Admin [TEST]"}'),
  ('00000000-0000-4000-a000-0000000000a2', 'content@qa.reso.invalid', now(), extensions.crypt(:'qa_password', extensions.gen_salt('bf', 4)), '{}', '{"display_name": "QA Inhalte [TEST]"}'),
  ('00000000-0000-4000-a000-0000000000a3', 'support@qa.reso.invalid', now(), extensions.crypt(:'qa_password', extensions.gen_salt('bf', 4)), '{}', '{"display_name": "QA Support [TEST]"}'),
  ('00000000-0000-4000-a000-0000000000a4', 'moderation@qa.reso.invalid', now(), extensions.crypt(:'qa_password', extensions.gen_salt('bf', 4)), '{}', '{"display_name": "QA Moderation [TEST]"}'),
  ('00000000-0000-4000-a000-0000000000a5', 'schuladmin@qa.reso.invalid', now(), extensions.crypt(:'qa_password', extensions.gen_salt('bf', 4)), '{}', '{"display_name": "QA Schuladmin [TEST]"}'),
  ('00000000-0000-4000-a000-0000000000a6', 'lizenzen@qa.reso.invalid', now(), extensions.crypt(:'qa_password', extensions.gen_salt('bf', 4)), '{}', '{"display_name": "QA Lizenzen [TEST]"}'),
  ('00000000-0000-4000-a000-0000000000a7', 'lehrkraft@qa.reso.invalid', now(), extensions.crypt(:'qa_password', extensions.gen_salt('bf', 4)), '{}', '{"display_name": "QA Lehrkraft [TEST]"}'),
  ('00000000-0000-4000-a000-0000000000a8', 'privat@qa.reso.invalid', now(), extensions.crypt(:'qa_password', extensions.gen_salt('bf', 4)), '{}', '{"display_name": "QA Privat [TEST]", "signup_role": "private_participant"}'),
  ('00000000-0000-4000-a000-0000000000a9', 'eltern@qa.reso.invalid', now(), extensions.crypt(:'qa_password', extensions.gen_salt('bf', 4)), '{}', '{"display_name": "QA Eltern [TEST]", "signup_role": "parent"}');
insert into auth.users (id, email, email_confirmed_at, raw_app_meta_data, raw_user_meta_data) values
  ('00000000-0000-4000-a000-0000000000b1', 'qa.mia@students.reso.invalid', now(),
   '{"account_kind": "student", "username": "qa.mia"}', '{"display_name": "Mia [TEST]"}');
update auth.users set encrypted_password = extensions.crypt(pg_temp.student_pw(id, '482916', :'pepper'), extensions.gen_salt('bf', 4))
 where id = '00000000-0000-4000-a000-0000000000b1';

insert into public.user_roles (user_id, role_key, school_id) values
  ('00000000-0000-4000-a000-0000000000a1', 'super_admin', null),
  ('00000000-0000-4000-a000-0000000000a2', 'content_manager', null),
  ('00000000-0000-4000-a000-0000000000a3', 'support', null),
  ('00000000-0000-4000-a000-0000000000a4', 'moderator', null),
  ('00000000-0000-4000-a000-0000000000a5', 'school_admin', '00000000-0000-4000-b000-0000000000a1'),
  ('00000000-0000-4000-a000-0000000000a6', 'license_manager', null),
  ('00000000-0000-4000-a000-0000000000a7', 'teacher', null);

insert into public.school_memberships (school_id, user_id, member_role) values
  ('00000000-0000-4000-b000-0000000000a1', '00000000-0000-4000-a000-0000000000a7', 'teacher'),
  ('00000000-0000-4000-b000-0000000000a1', '00000000-0000-4000-a000-0000000000b1', 'student');

insert into public.classes (id, school_id, name, grade_label, school_year, created_by)
values ('00000000-0000-4000-c000-0000000000a1', '00000000-0000-4000-b000-0000000000a1', 'QA 6a', '6', '2026/27',
        '00000000-0000-4000-a000-0000000000a7');
insert into public.class_teachers (class_id, teacher_id, is_owner)
values ('00000000-0000-4000-c000-0000000000a1', '00000000-0000-4000-a000-0000000000a7', true);
insert into public.class_memberships (class_id, student_id, status, decided_at, decided_by)
values ('00000000-0000-4000-c000-0000000000a1', '00000000-0000-4000-a000-0000000000b1', 'active', now(),
        '00000000-0000-4000-a000-0000000000a7');
insert into public.parent_student_links (parent_id, student_id)
values ('00000000-0000-4000-a000-0000000000a9', '00000000-0000-4000-a000-0000000000b1');

insert into public.licenses (id, product_id, school_id, status, starts_at, ends_at, duration_months, max_seats, source, purchase_reference)
select '00000000-0000-4000-d000-0000000000a1', p.id, '00000000-0000-4000-b000-0000000000a1', 'active',
       now() - interval '40 days', now() + interval '11 months', 12, 30, 'manual', 'QA-TEST'
  from public.products p where p.key = 'school_of_joy_de';
insert into public.license_class_assignments (license_id, class_id, enabled_by, first_enabled_at)
values ('00000000-0000-4000-d000-0000000000a1', '00000000-0000-4000-c000-0000000000a1',
        '00000000-0000-4000-a000-0000000000a7', now() - interval '40 days');

insert into public.licenses (product_id, user_id, status, starts_at, ends_at, duration_months, source, purchase_reference)
select p.id, '00000000-0000-4000-a000-0000000000a8', 'active', now(), now() + interval '12 months', 12, 'manual', 'QA-PRIVAT'
  from public.products p where p.key = 'mental_vacation';

-- Onboarding für alle QA-Konten abgeschlossen (außer Ben: zeigt den Onboarding-Ablauf)
update public.profiles set onboarding_completed_at = now()
 where id <> '00000000-0000-4000-a000-000000000003';
