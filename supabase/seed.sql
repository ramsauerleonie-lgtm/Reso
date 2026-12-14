-- =============================================================================
-- RESO – Seed für lokale Entwicklung und die Supabase-TESTumgebung. Ausschließlich fiktive Demo-Daten.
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

-- -----------------------------------------------------------------------------
-- Phase 5: Demo-Inhalte für School of Joy – Deutsch (nur lokal, als [DEMO] markiert).
-- Keine offiziellen Inhalte: Texte sind Platzhalter, Mediendateien existieren
-- lokal nicht (Player zeigen dann „Medium noch nicht verfügbar“).
-- -----------------------------------------------------------------------------
-- Freischaltung vor 65 Tagen → Module 1–3 verfügbar, ab Modul 4 gesperrt (monatlich).
update public.license_class_assignments set first_enabled_at = now() - interval '65 days'
 where license_id = '00000000-0000-4000-d000-000000000001';

update public.modules m set status = 'published'
  from public.programs pr
 where pr.id = m.program_id and pr.slug = 'school-of-joy-de';

insert into public.media_assets (id, kind, storage_path, mime_type, duration_seconds, locale) values
  ('00000000-0000-4000-e000-000000000001', 'video', 'demo/modul-1/video.mp4', 'video/mp4', 504, 'de'),
  ('00000000-0000-4000-e000-000000000002', 'captions', 'demo/modul-1/video.de.vtt', 'text/vtt', null, 'de'),
  ('00000000-0000-4000-e000-000000000003', 'audio', 'demo/modul-1/audio.mp3', 'audio/mpeg', 730, 'de'),
  ('00000000-0000-4000-e000-000000000004', 'pdf', 'demo/modul-1/workbook.pdf', 'application/pdf', null, 'de');

insert into public.module_contents (id, module_id, position, kind, audience, media_asset_id, captions_asset_id,
                                    duration_seconds, is_required, status)
select v.id::uuid, m.id, v.pos, v.kind, v.audience, v.media::uuid, v.captions::uuid, v.duration, v.required, 'published'
  from (values
    ('00000000-0000-4000-f000-000000000101', 1, 1, 'video', 'learner', '00000000-0000-4000-e000-000000000001', '00000000-0000-4000-e000-000000000002', 504, true),
    ('00000000-0000-4000-f000-000000000102', 1, 2, 'audio', 'learner', '00000000-0000-4000-e000-000000000003', null, 730, true),
    ('00000000-0000-4000-f000-000000000103', 1, 3, 'workbook', 'learner', '00000000-0000-4000-e000-000000000004', null, null, true),
    ('00000000-0000-4000-f000-000000000104', 1, 4, 'exercise', 'learner', null, null, null, true),
    ('00000000-0000-4000-f000-000000000105', 1, 5, 'group_task', 'learner', null, null, null, false),
    ('00000000-0000-4000-f000-000000000106', 1, 6, 'pdf', 'teacher', '00000000-0000-4000-e000-000000000004', null, null, false),
    ('00000000-0000-4000-f000-000000000201', 2, 1, 'text', 'learner', null, null, null, true),
    ('00000000-0000-4000-f000-000000000202', 2, 2, 'audio', 'learner', '00000000-0000-4000-e000-000000000003', null, 730, true),
    ('00000000-0000-4000-f000-000000000301', 3, 1, 'video', 'learner', '00000000-0000-4000-e000-000000000001', null, 504, true),
    ('00000000-0000-4000-f000-000000000302', 3, 2, 'closing', 'learner', null, null, null, true)
  ) as v(id, modpos, pos, kind, audience, media, captions, duration, required)
  join public.modules m on m.position = v.modpos
  join public.programs pr on pr.id = m.program_id and pr.slug = 'school-of-joy-de';

insert into public.content_translations (content_id, locale, title, body, learning_goals)
select c.id, 'de', '[DEMO] ' || case c.kind
    when 'video' then 'Einführungsvideo' when 'audio' then 'Audioübung' when 'workbook' then 'Workbook'
    when 'exercise' then 'Übungen' when 'group_task' then 'Gruppenaufgabe' when 'pdf' then 'Material für Lehrkräfte'
    when 'text' then 'Einführung' when 'closing' then 'Abschlussaktivität' end,
  '[DEMO] Beispieltext für die lokale Entwicklung. Der offizielle Inhalt folgt über das CMS.',
  case when c.kind = 'video' then array['[DEMO] Lernziel 1', '[DEMO] Lernziel 2'] else '{}'::text[] end
  from public.module_contents c where c.id::text like '00000000-0000-4000-f000-%';

update public.module_translations mt
   set description = '[DEMO] Kurzbeschreibung – der offizielle Text folgt.',
       intro = '[DEMO] Einführung in das Modul.',
       reflection_questions = array['[DEMO] Reflexionsfrage 1', '[DEMO] Reflexionsfrage 2']
  from public.modules m join public.programs pr on pr.id = m.program_id
 where mt.module_id = m.id and pr.slug = 'school-of-joy-de' and m.position <= 3;

insert into public.exercises (id, content_id, position, type) values
  ('00000000-0000-4000-f100-000000000001', '00000000-0000-4000-f000-000000000103', 1, 'free_text'),
  ('00000000-0000-4000-f100-000000000002', '00000000-0000-4000-f000-000000000103', 2, 'free_text'),
  ('00000000-0000-4000-f100-000000000003', '00000000-0000-4000-f000-000000000103', 3, 'reflection'),
  ('00000000-0000-4000-f100-000000000011', '00000000-0000-4000-f000-000000000104', 1, 'single_choice'),
  ('00000000-0000-4000-f100-000000000012', '00000000-0000-4000-f000-000000000104', 2, 'multiple_choice'),
  ('00000000-0000-4000-f100-000000000013', '00000000-0000-4000-f000-000000000104', 3, 'scale'),
  ('00000000-0000-4000-f100-000000000014', '00000000-0000-4000-f000-000000000104', 4, 'checklist'),
  ('00000000-0000-4000-f100-000000000015', '00000000-0000-4000-f000-000000000104', 5, 'matching');

insert into public.exercise_translations (exercise_id, locale, definition) values
  ('00000000-0000-4000-f100-000000000001', 'de', '{"prompt": "[DEMO] Workbook-Seite 1: Beispielfrage"}'),
  ('00000000-0000-4000-f100-000000000002', 'de', '{"prompt": "[DEMO] Workbook-Seite 2: Beispielfrage"}'),
  ('00000000-0000-4000-f100-000000000003', 'de', '{"prompt": "[DEMO] Workbook-Seite 3: Beispielreflexion"}'),
  ('00000000-0000-4000-f100-000000000011', 'de', '{"prompt": "[DEMO] Einfachauswahl", "options": [{"id": "a", "label": "Option A"}, {"id": "b", "label": "Option B"}]}'),
  ('00000000-0000-4000-f100-000000000012', 'de', '{"prompt": "[DEMO] Mehrfachauswahl", "options": [{"id": "a", "label": "Option A"}, {"id": "b", "label": "Option B"}, {"id": "c", "label": "Option C"}]}'),
  ('00000000-0000-4000-f100-000000000013', 'de', '{"prompt": "[DEMO] Skala", "min": 1, "max": 5, "minLabel": "wenig", "maxLabel": "viel"}'),
  ('00000000-0000-4000-f100-000000000014', 'de', '{"prompt": "[DEMO] Checkliste", "items": [{"id": "a", "label": "Punkt 1"}, {"id": "b", "label": "Punkt 2"}]}'),
  ('00000000-0000-4000-f100-000000000015', 'de', '{"prompt": "[DEMO] Zuordnung", "pairs": [{"id": "a", "left": "Begriff A", "right": "Erklärung A"}, {"id": "b", "left": "Begriff B", "right": "Erklärung B"}]}');

-- Echtes Supabase-Auth (GoTrue) erwartet leere Zeichenketten statt NULL in den
-- Token-Spalten (sonst bricht u. a. die Benutzerliste im Dashboard). Die lokale
-- Nachbildung hat diese Spalten nicht – daher nur, wenn vorhanden.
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
    where id::text like '00000000-0000-4000-a000-%';
  end if;
end $$;
