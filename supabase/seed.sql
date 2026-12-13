-- =============================================================================
-- RESO – Seed für die LOKALE Entwicklung. Ausschließlich fiktive Demo-Daten.
-- Alle Konten und die Schule sind als Demo gekennzeichnet (is_demo = true) und
-- dadurch technisch von echten Daten getrennt. Die Konten haben kein Passwort
-- (keine Anmeldung möglich); der Demo-Zugang folgt in einer späteren Phase.
-- Niemals in Produktion einspielen.
-- =============================================================================

insert into auth.users (id, email, raw_app_meta_data, raw_user_meta_data) values
  ('00000000-0000-4000-a000-000000000001', 'demo.lehrkraft@demo.reso.invalid',
   '{"is_demo": true}', '{"display_name": "Frau Demo [DEMO]"}'),
  ('00000000-0000-4000-a000-000000000002', 'demo.ada@students.reso.invalid',
   '{"is_demo": true, "account_kind": "student", "username": "demo.ada"}', '{"display_name": "Ada [DEMO]"}'),
  ('00000000-0000-4000-a000-000000000003', 'demo.ben@students.reso.invalid',
   '{"is_demo": true, "account_kind": "student", "username": "demo.ben"}', '{"display_name": "Ben [DEMO]"}'),
  ('00000000-0000-4000-a000-000000000004', 'demo.eltern@demo.reso.invalid',
   '{"is_demo": true}', '{"display_name": "Familie Demo [DEMO]", "signup_role": "parent"}');

insert into public.user_roles (user_id, role_key)
values ('00000000-0000-4000-a000-000000000001', 'teacher');

insert into public.schools (id, name, country, city, school_type, is_demo)
values ('00000000-0000-4000-b000-000000000001', 'Demo-Schule Bergblick [DEMO]', 'AT', 'Demostadt [DEMO]', 'secondary', true);

insert into public.school_memberships (school_id, user_id, member_role) values
  ('00000000-0000-4000-b000-000000000001', '00000000-0000-4000-a000-000000000001', 'teacher'),
  ('00000000-0000-4000-b000-000000000001', '00000000-0000-4000-a000-000000000002', 'student');

insert into public.classes (id, school_id, name, grade_label, school_year, created_by)
values ('00000000-0000-4000-c000-000000000001', '00000000-0000-4000-b000-000000000001',
        'Demo 7b', '7', '2026/27', '00000000-0000-4000-a000-000000000001');

insert into public.class_teachers (class_id, teacher_id, is_owner)
values ('00000000-0000-4000-c000-000000000001', '00000000-0000-4000-a000-000000000001', true);

insert into public.class_memberships (class_id, student_id, status, decided_at, decided_by) values
  ('00000000-0000-4000-c000-000000000001', '00000000-0000-4000-a000-000000000002', 'active', now(),
   '00000000-0000-4000-a000-000000000001'),
  ('00000000-0000-4000-c000-000000000001', '00000000-0000-4000-a000-000000000003', 'pending', null, null);

insert into public.parent_student_links (parent_id, student_id)
values ('00000000-0000-4000-a000-000000000004', '00000000-0000-4000-a000-000000000002');

-- Demo-Schullizenz (fiktiv) und Freischaltung für die Demo-Klasse.
insert into public.licenses (id, product_id, school_id, status, starts_at, ends_at, duration_months, max_seats,
                             source, purchase_reference, is_demo)
select '00000000-0000-4000-d000-000000000001', p.id, '00000000-0000-4000-b000-000000000001', 'active',
       now(), now() + interval '12 months', 12, 30, 'manual', 'DEMO-LIZENZ', true
  from public.products p where p.key = 'school_of_joy_de';

insert into public.license_class_assignments (license_id, class_id, enabled_by)
values ('00000000-0000-4000-d000-000000000001', '00000000-0000-4000-c000-000000000001',
        '00000000-0000-4000-a000-000000000001');
