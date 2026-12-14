# DATABASE – RESO | Resonanz Valley

Stand: Phase 6 (2026-12-13). Quelle der Wahrheit sind die Migrationen in `supabase/migrations/`. TypeScript-Typen werden daraus erzeugt (`npm run db:types` → `src/lib/supabase/database.types.ts`).

## Grundsätze

- **RLS überall:** Jede Tabelle in `public` hat Row Level Security. Ein Test (`010-security-baseline.sql`) schlägt fehl, sobald eine Tabelle ohne RLS hinzukommt.
- **Rechte immer ausdrücklich.** Neue Supabase-Projekte vergeben auf Objekte, die `postgres` (die Migrationen) anlegt, keine automatischen Rechte an `anon`/`authenticated`/`service_role`. Jede neue Tabelle, Sicht, Sequenz und Funktion bekommt ihre `grant`s in derselben Migration (Bestand: `20261214000300_explicit_grants.sql`). `authenticated` nie `truncate`/`trigger`/`references`/`maintain` (Test vorhanden).
- **anon hat keine Tabellenrechte.** Nicht angemeldete Zugriffe laufen nur über den Next.js-Server, der dafür eng begrenzte Funktionen nutzt.
- **Schreiben über geprüfte Funktionen:** Rollen, Mitgliedschaften und Codes werden nie direkt beschrieben, sondern über `SECURITY DEFINER`-Funktionen mit Berechtigungsprüfung, festem `search_path = ''` und Audit-Eintrag.
- **Schema `private`:** Interne Tabellen (Codes, Secrets, Rate-Limits) und Hilfsfunktionen für Policies. Wird von der Data-API (PostgREST) nicht ausgeliefert; `anon`/`authenticated` haben keine Tabellenrechte darauf.
- **Spaltenrechte:** Wo Personen eigene Zeilen ändern dürfen, sind nur unkritische Spalten freigegeben (z. B. `profiles.display_name`, nicht `account_kind` oder `is_demo`).
- **Demo-Trennung:** Demo-Konten (`profiles.is_demo`) und Demo-Schulen (`schools.is_demo`) können technisch nicht mit echten Daten verbunden werden (Trigger `private.assert_same_demo_scope`).

## Migrationen

| Datei | Inhalt |
|---|---|
| `20261213000100_foundation.sql` | Rollen, Berechtigungen, Profile, Rollenzuweisungen, Einstellungen, Ziele, Einwilligungen, App-Einstellungen, Audit-Log, Rate-Limits, Konto-Trigger, Admin-RPCs |
| `20261213000200_tenancy.sql` | Schulen, Schul- und Klassenmitgliedschaften, Klassenlehrkräfte, Eltern-Kind-Verknüpfungen, Profil-Sichtbarkeit, Klassen-RPCs |
| `20261213000300_access_codes.sql` | Gehashte Zugangscodes (Klassen-, Schüler-Einmal-, Eltern-, Einladungscodes) mit Einlöse-RPCs |
| `20261213000400_school_management.sql` | Schul-Stammdaten, Klassenzeitraum/Archiv/Übertrag/Löschen, von Lehrkräften angelegte Schülerkonten, Zugangssperre, Importprotokoll, Produkte, Lizenzen, Klassenfreischaltungen, Aktivierungscodes, Ablauf-Erinnerungen |
| `20261213000500_programs.sql` | Programme, Module, Inhalte, Medien (Bucket `program-media`), Übungen und Antworten, Fortschritt, Lernereignisse, Notizen, Merkliste, Freischaltungen, Lernstatistik |
| `20261213000600_personal_growth.sql` | Check-ins, Reflexionsbuch, Ziele, Stärken/Interessen, Einzelfreigaben + Zugriffsprotokoll, Abzeichen, Resonanzpunkte |
| `20261213000900_family.sql` | Impulse für den Familienalltag, Eltern-RPCs (Kinder, Lernfortschritt, Eltern-Materialien), Transparenz für Kinder, Eltern-Zugriff in `can_view_content` |
| `20261214000300_explicit_grants.sql` | Ausdrückliche Rechte für `authenticated`/`service_role` (vorher implizit durch Supabase-Standardrechte), Entzug von `truncate`/`trigger`/`references`/`maintain` für `authenticated` und aller Rechte für `anon` |

## Tabellen

### Konfiguration (lesbar für angemeldete Konten, nur per Migration änderbar)
| Tabelle | Zweck |
|---|---|
| `roles` | `student`, `teacher`, `parent`, `private_participant` sowie Admin-Untergruppen `super_admin`, `content_manager`, `support`, `moderator`, `school_admin` (schulbezogen), `license_manager` |
| `permissions` | z. B. `users.read`, `users.manage_roles`, `users.invite`, `schools.manage`, `classes.manage_all`, `content.manage`, `content.publish`, `licenses.manage`, `moderation.manage`, `audit.read`, `settings.manage` |
| `role_permissions` | Zuordnung; `super_admin` hat alle Berechtigungen, `support` nur `users.read` (keine privaten Inhalte) |

### Identität
| Tabelle | Personenbezug | Lesen | Schreiben |
|---|---|---|---|
| `profiles` | Anzeigename/Alias, Benutzername (Schüler:innen), Sprache, Demo-Kennzeichen | siehe „Profil-Sichtbarkeit“ | eigene Zeile: nur `display_name`, `locale`, `onboarding_completed_at` |
| `user_roles` | Rollen je Person (optional schulbezogen, Ablauf, Widerruf) | eigene; Admins mit `users.read` | **nie direkt**; nur `admin_grant_role`/`admin_revoke_role`, Einladungen, Konto-Trigger |
| `user_preferences` | Theme, Schriftgröße, Handschrift, Teilen-Modus | nur eigene | nur eigene (kein Insert/Delete) |
| `user_goals` | Onboarding-Ziele (max. 4 aus 6 festen Schlüsseln) | nur eigene | nur eigene |
| `consents` | Einwilligungen mit Textversion | nur eigene | erteilen; widerrufen nur über `withdrawn_at`; nie löschen |

### Mandanten
| Tabelle | Lesen | Schreiben |
|---|---|---|
| `schools` | Mitglieder, Schul-Admins, Admins mit `schools.manage`/`users.read` | nur `admin_create_school`, `update_school` (`schools.manage`; Schul-Admins für ihre Schule) |
| `school_memberships` | eigene; Schul-Admins; Lehrkräfte sehen Lehrkräfte der Schule und ihre eigenen Schüler:innen | nur über RPCs/Einladungen |
| `classes` | Klassenlehrkräfte, Schul-Admins, eigene Klasse (Schüler:in, auch angefragt) | nur `create_class`, `update_class`, `set_class_archived`, `transfer_class`, `delete_class` |
| `class_teachers` | Lehrkräfte der Klasse, aktive Schüler:innen der Klasse | `create_class`, `add_class_teacher` |
| `class_memberships` | eigene; Klassenlehrkräfte; Schul-Admins | `register_student_join` (Server), `enroll_created_student`, `decide_join_request`, `move_student`, `remove_student_from_class` |
| `parent_student_links` | Elternteil, Kind, Admins mit `users.read` | `redeem_parent_link_code`, `revoke_parent_link` |

### Produkte und Lizenzen (Phase 4)
| Tabelle | Lesen | Schreiben |
|---|---|---|
| `products` | veröffentlichte für alle Angemeldeten; Entwürfe nur mit `content.manage`/`licenses.manage` | nur per Migration (CMS folgt in Phase 9) |
| `licenses` | Inhaber:in (Person), Lehrkräfte/Schul-Admins der Inhaberschule, `licenses.manage` | `admin_create_license`, `admin_create_license_codes`, `admin_update_license`, `admin_renew_license`, `redeem_license_code` |
| `license_class_assignments` | Lehrkräfte der Klasse, Lizenzinhaber:in, `licenses.manage` | nur `set_class_product`, `transfer_class` |
| `student_imports` | Lehrkräfte der Klasse, Schul-Admins | nur `log_student_import`; Details enthalten nur Zeilennummern, Status und Fehlerschlüssel – keine Namen |
| View `license_overview` | wie `licenses` (`security_invoker`) | – |

**Lizenzstatus** (`private.license_state`): `pending` (Aktivierungscode noch nicht eingelöst) · `scheduled` (Start in der Zukunft) · `active` · `expired` (Ende überschritten) · `suspended` · `revoked`. Gespeichert wird nur `status` (pending/active/suspended/revoked) und der Zeitraum; „abgelaufen“ ergibt sich aus `ends_at`.

**Zugriff auf Inhalte** (`private.has_product_access`, ab Phase 5 in Inhalts-Policies): eigene aktive Lizenz oder aktive Mitgliedschaft in einer nicht archivierten Klasse mit aktiver, freigeschalteter Lizenz; gesperrte Konten (`profiles.access_disabled_at`) nie.

**Plätze** (`private.license_seats_used`): verschiedene aktive Schüler:innen in nicht archivierten Klassen, für die die Lizenz freigeschaltet ist. `private.assert_class_seats` wirft `RS409`, bevor eine weitere Person die Grenze überschreiten würde (Bestätigen, Anlegen, Verschieben, Freischalten, Übertragen). `RS410` = Produkt in der Klasse schon über eine andere Lizenz freigeschaltet.

### Protokoll
| Tabelle | Lesen | Schreiben |
|---|---|---|
| `audit_logs` | nur mit `audit.read` (global oder für die eigene Schule) | nur `private.audit()` aus geprüften Funktionen |
| `app_settings` | öffentliche Einträge für alle Angemeldeten; alle mit `settings.manage` | `settings.manage` |

### Intern (`private`)
| Tabelle | Zweck |
|---|---|
| `access_codes` | alle Codes, nur als HMAC-SHA-256 (`code_hash`), mit Ablauf, Nutzungsgrenze, Widerruf |
| `code_redemptions` | wer welchen Code wann eingelöst hat |
| `rate_limits` | Zähler je Bucket/Subjekt/Zeitfenster |
| `app_secrets` | Pepper für Code-Hashes (bei der Migration zufällig erzeugt) |
| `license_reminders` | bereits erfasste Ablauf-Erinnerungen (30/7 Tage) zur Vermeidung von Doppelversand |

## Profil-Sichtbarkeit (`private.can_see_profile`)

Ein Profil (nur Stammdaten, keine Inhalte) ist sichtbar für
- die Person selbst,
- Admins mit globalem `users.read`,
- Lehrkräfte, die die Person in einer Klasse haben (aktiv oder angefragt),
- verknüpfte Eltern,
- Lehrkräfte derselben Schule untereinander,
- Schüler:innen für die Lehrkräfte ihrer aktiven Klassen,
- Schul-Admins für Mitglieder ihrer Schule.

**Mitschüler:innen sehen einander nicht.**

## Programme und Lernen (Phase 5)

| Tabelle | Zweck | Lesen | Schreiben |
|---|---|---|---|
| `programs`, `program_translations` | Programm je Produkt (Szene, Zielgruppe, Sprache, `unlock_mode` monthly/all/manual, Status) | veröffentlicht + Zugriff/Vorschau, `content.manage` | nur Migration / `admin_set_program_unlock_mode` |
| `modules`, `module_translations` | Module (Position, `unlock_after_days`, Platzhalter-Kennzeichen), Intro, Lernziele, Reflexionsfragen | `private.can_view_module` | nur Migration (CMS Phase 9) |
| `module_contents`, `content_translations` | Einheiten (text/video/audio/workbook/pdf/exercise/group_task/closing), Zielgruppe learner/teacher/parent | `private.can_view_content` | nur Migration |
| `media_assets` | Medienmetadaten, `storage_path` im privaten Bucket | nur `content.manage` (Pfade nie an Lernende) | nur Migration |
| `exercises`, `exercise_translations` | Übungstyp + Definition (JSON, Zod-geprüft in der App) | wie Inhalt | nur Migration |
| `exercise_responses` | Antworten (max. 8 000 Zeichen JSON) | **nur Eigentümer:in** | `save_exercise_response`, löschen eigene |
| `user_progress`, `learning_events` | Status je Einheit (started/completed, Position) und Ereignisse für die Statistik | nur Eigentümer:in | `record_progress`, `reset_progress` |
| `module_notes` | persönliche Notiz je Modul (≤ 5 000 Zeichen) | nur Eigentümer:in | eigene, nur für sichtbare Module |
| `bookmarks` | Merkliste (Programm/Modul/Inhalt) | nur Eigentümer:in | eigene einfügen/löschen |
| `module_unlocks` | Freischaltung je Klasse **oder** Person ab Datum | `content.manage` | `admin_set_module_unlock` |
| `license_class_assignments.first_enabled_at` | Beginn der monatlichen Freischaltung je Klasse (wird beim erneuten Einschalten nicht zurückgesetzt) | wie Zuordnung | Trigger/RPC |

Freischaltung (`private.module_available_from`): frühestes Datum aus Regel (Startdatum = `private.program_access_start` + (Position − 1) Monate bzw. `unlock_after_days`; `all` = Startdatum; `manual` = nie), Ausnahmen aus `module_unlocks` und dem ersten Beginn der Person im Modul (Begonnenes bleibt verfügbar). Ohne nutzbare Lizenz oder bei gesperrtem Konto gibt es keinen Zugriff.

| Funktion | Zweck / Prüfung |
|---|---|
| `program_modules(p_program)` | Module mit Zustand (locked/available/started/completed), Datum, Medienarten, Pflichteinheiten |
| `my_programs()` | eigene Programme mit Zugangsbeginn, Klasse, Fortschritt |
| `content_media(p_content, p_variant)` | Speicherpfad nur bei Lernrecht bzw. Vorschau; nur für den Medien-Endpunkt |
| `record_progress`, `reset_progress` | nur für lernbare Einheiten; „abgeschlossen“ wird nie herabgestuft |
| `save_exercise_response` | Antwort prüfen (Objekt, Größe) und speichern; `22023` bei ungültiger Antwort |
| `my_learning_stats(p_tz)` | Woche, Vorwoche, Wochenziel, Tage in Resonanz, 7-Tage-Verlauf – nur aus `learning_events`/`user_progress` |
| `class_learning_overview(p_class)` | je Schüler:in Anzahl Module gesamt/abgeschlossen und Datum der letzten Aktivität; nur `can_manage_class`; keine Antworten |
| `admin_set_program_unlock_mode`, `admin_set_module_unlock` | `content.manage`, protokolliert |

## Persönliche Entwicklung (Phase 6)

| Tabelle | Zweck | Lesen | Schreiben |
|---|---|---|---|
| `checkins` | 4 Skalen 1–5 (alle optional), `note_enc`, `reflection_enc` (Chiffrat), Themen | nur Eigentümer:in | eigene; Eigentümer/Zeitpunkt nicht änderbar; max. 10/Tag (`RS429`) |
| `journal_entries` | Reflexion/Erfolgsmoment/Veränderung, `title_enc`, `body_enc` | nur Eigentümer:in | eigene; max. 50/Tag |
| `personal_goals`, `goal_steps` | Ziele (aktiv/pausiert/erreicht) mit Schritten | nur Eigentümer:in | eigene; max. 20 offene Ziele, 20 Schritte |
| `goal_events` | „Ziel erreicht“, einmal je Ziel, bleibt beim Löschen erhalten | nur Eigentümer:in | nur Trigger |
| `personal_traits` | Stärken/Interessen (freier Text) | nur Eigentümer:in | eigene; max. 30 je Art |
| `entry_shares` | Freigabe eines Eintrags an eine Lehrkraft (Klasse, widerrufen am) | nur Eigentümer:in | `share_entry`, `revoke_share` |
| `entry_access_log` | jeder Abruf durch die Lehrkraft | nur Eigentümer:in | nur `open_shared_entry` |
| `badges` | Abzeichen-Definitionen (Kennzahl, Schwelle) | angemeldet | nur Migration |

Chiffrat-Spalten akzeptieren nur `rv1.<key>.<iv>.<data>` (`private.is_ciphertext`); Klartext wird mit `23514` abgelehnt.

| Funktion | Zweck / Prüfung |
|---|---|
| `my_share_targets()` | Lehrkräfte aktiver, nicht archivierter Klassen; nur Schülerkonten, nicht gesperrt, Teilen-Modus „Jedes Mal entscheiden“ |
| `share_entry(type, entry, teacher)` | nur eigene Einträge, nur an `my_share_targets`; 30/h; Audit ohne Inhalt |
| `revoke_share(share)` | nur Eigentümer:in |
| `shared_with_me()` / `open_shared_entry(share)` | Lehrkraft; nur offene Freigaben (nicht widerrufen, Lehrkraft unterrichtet die Klasse noch, Mitgliedschaft aktiv); Öffnen protokolliert |
| `my_privacy_overview()` | eigene Zählungen und Teilen-Modus |
| `my_achievements()` | Punkte, Zähler, Abzeichen mit Erreicht-Datum – aus `learning_events` (erster Abschluss je Einheit) und `goal_events` |

## Community und Nachrichten (Phase 7)

Migration `20261213000700_community.sql`. Schulen erhalten `community_enabled`, `messaging_enabled`, `student_direct_messages_enabled` (änderbar nur über `set_school_communication`, `schools.manage`).

| Tabelle | Zweck | Lesen |
|---|---|---|
| `community_categories` | Austausch / Motivation / Frage | alle angemeldeten |
| `community_groups` | Räume (class, school, students_global, teachers, parents, program, custom); `moderation_mode` post/pre | `private.can_access_group` |
| `community_group_members` | Mitglieder eigener/Programm-Gruppen | nur über Funktionen |
| `community_posts`, `community_comments` | Beiträge (Status pending/published/rejected/hidden/removed/deleted, anonym), Kommentare | nur über Funktionen (`group_feed`, `post_detail`, `post_comments`) |
| `community_reactions`, `community_saves`, `community_post_hides` | Reaktionen, Merkliste, „für mich ausblenden“ | eigene / über Funktionen |
| `community_polls`, `community_poll_votes` | Umfragen | über Funktionen |
| `community_consents`, `community_restrictions` | Regelzustimmung (Version), Einschränkungen | eigene |
| `user_blocks` | Blockierungen | eigene |
| `conversations`, `conversation_members`, `conversation_reads`, `messages` | Klassenchat, 1:1, Gruppe | `can_read_conversation` (Nachrichten nur `visible`) |
| `content_reports`, `moderation_actions`, `community_notices` | Meldungen, Protokoll, Hinweise | eigene Meldungen/Hinweise; Rest über Moderationsfunktionen |

Wichtige Funktionen: `accept_community_rules`, `my_groups`, `group_feed`, `create_post`, `update_post`, `delete_post`, `create_comment`, `set_reaction`, `vote_poll`, `report_content`, `block_user`, `moderate_content`, `moderate_message`, `moderation_queue`, `moderation_reports`, `resolve_report`, `reveal_author`, `restrict_user`, `create_group`, `set_group_members`, `my_conversations`, `conversation_messages`, `send_message`, `start_direct_conversation`, `create_group_conversation`, `my_community_status`. Fehlercodes: `RS428` Regeln nicht bestätigt, `RS423` eingeschränkt, `RS429` Rate-Limit.

## Projekte (Phase 7a)

Migration `20261213000800_projects.sql`. Alle Tabellen: RLS ohne Policies für angemeldete Konten – Zugriff nur über Funktionen.

| Tabelle | Zweck |
|---|---|
| `projects` | Projekt (Trägerschule, optional Klasse, Thema, Ziele, Zeitraum, Status, Demo) |
| `project_schools` | Partnerschulen (pending/active/declined/ended, Zustimmung Träger- und Partnerschule, Partner-Lehrkraft) |
| `project_members`, `project_teams` | Mitglieder (lead/member, Schule, Gruppe), Projektgruppen |
| `project_milestones`, `project_tasks` | Meilensteine, Aufgaben (Status, Zuständigkeit, Gruppe, Fälligkeit) |
| `project_materials` | Text/https-Links |
| `project_comments` | Kommentare/Updates (published/pending/hidden) |
| `project_results` | Ergebnisse/Präsentationen (Abschnitte als JSON, Entwurf/fertig, Sichtbarkeit members/class/school) |
| `project_ideas` | Vorschläge von Schüler:innen (offen/angenommen/abgelehnt) |
| `project_events` | Punkte-Ereignisse (Aufgabe einmal, Projektabschluss einmal je Person), ohne Fremdschlüssel → bleiben beim Löschen |

Wichtige Funktionen: `my_project_contexts`, `create_project`, `update_project`, `set_project_status`, `delete_project` (Titelbestätigung), `my_projects`, `project_detail`, `project_member_candidates`, `add_project_members`, `remove_project_member`, `save_project_team`, `set_member_team`, `save_milestone`, `save_project_task`, `set_task_status`, `save_project_material`, `project_comments`, `add_project_comment`, `moderate_project_comment`, `save_project_result`, `set_result_status`, `share_project_result`, `result_detail`, `shared_results`, `submit_project_idea`, `class_project_ideas`, `decide_project_idea`, `partner_school_options`, `invite_partner_school`, `pending_project_partnerships`, `partner_lead_candidates`, `decide_project_partnership`, `end_project_partnership`. `my_achievements` zählt zusätzlich `project_tasks` und `projects`.

## Eltern (Phase 8)

Migration `20261213000900_family.sql`.

| Tabelle/Funktion | Zweck |
|---|---|
| `family_impulses` | Impulse für den Familienalltag (Sprache, Titel, Text, Entwurf/veröffentlicht, Gültigkeit). Lesen: veröffentlicht bzw. `content.manage`; Schreiben nur per RPC |
| `my_children(locale)` | Verknüpfte Kinder mit Klasse, Schule, Programmen (Module gesamt/abgeschlossen) |
| `child_progress(child, from, to, locale)` | Programme, abgeschlossene Module mit Datum, Lerneinheiten je Woche (erstmaliger Abschluss, ≤ 52 Wochen) |
| `parent_materials(child, locale)` | Eltern-Materialien freigeschalteter Module des Kindes |
| `current_family_impulse(locale)` | Aktueller Impuls (wöchentlich wechselnd) oder leer → Platzhalter |
| `my_parent_viewers()` | Für Kinder: verbundene Elternkonten |
| `save_family_impulse`, `delete_family_impulse` | Redaktion (`content.manage`), protokolliert |
| `private.parent_can_view_module`, `private.assert_parent_of` | Prüfungen (Verknüpfung, Rolle, aktive Konten, Demo-Trennung, Freischaltung beim Kind) |

## Administration (Phase 9)

Migration `20261213001000_admin.sql`. Neues Recht `support.manage` (super_admin, support). Module/Inhalte kennen zusätzlich den Status `archived`.

| Tabelle/Funktion | Zweck |
|---|---|
| `content_versions` | Stand vor jeder CMS-Änderung (Programm, Modul, Inhalt, Übung), höchstens 50 je Element; lesbar mit `content.manage` |
| `cms_save_program/module/content/exercise` | Anlegen/Ändern inkl. Übersetzungen (de/en); neues Programm → Entwurf + unveröffentlichtes Produkt |
| `cms_duplicate_module`, `cms_reorder`, `cms_set_status`, `cms_delete`, `cms_restore_version` | Kopie als Entwurf, Reihenfolge (vollständige Liste), Status (Veröffentlichen nur `content.publish`), Löschen nur Entwürfe ohne Lernspuren, Wiederherstellen |
| `media_assets` (+ `title`, `original_name`, `status`) | Medien; `cms_create_media` (Typ/Größe geprüft, Pfad `cms/<art>/<id>.<ext>`, 200/h), `cms_media_ready`, `cms_update_media`, `cms_media_usage`, `cms_delete_media` (nur ungenutzt), `cms_media_path` |
| `content_image(content, asset)`, `program_cover(program)` | Bild nur, wenn der Inhalt sichtbar ist und das Bild im Text steht; Cover für sichtbare Programme |
| `support_tickets`, `support_messages`, `support_attachments` | Anfragen, Verlauf (interne Notizen, Support-Kennzeichen), Anhänge (Bucket `support-attachments`, 5 MB, Bild/PDF). Keine direkten Rechte |
| `create_support_ticket`, `my_support_tickets`, `close_my_support_ticket`, `support_ticket_detail`, `add_support_message` | Anfragende Person (5/h, ≤ 10 offen; Datenschutz → hohe Priorität) und Support |
| `update_support_ticket`, `support_queue`, `support_staff` | Nur Support (`support.manage`), protokolliert |
| `create_support_attachment`, `support_attachment_ready`, `support_attachment_path` | Anhänge (keine Schülerkonten, ≤ 5 je Ticket) |
| `private.collect_expired_support_attachments()` | Löscht Anhänge 90 Tage nach Abschluss, gibt Pfade zurück (Aufruf per Zeitplan ab Phase 10) |
| `admin_search_users`, `admin_user_detail`, `admin_set_account_access` | Suche (Name/Benutzername, exakte E-Mail nur Erwachsene), Stammdaten ohne private Inhalte, Sperren mit Begründung (nicht das eigene Konto) |
| `admin_stats()` | Nur Zählwerte, ohne Demo-Daten |
| `admin_settings()`, `admin_set_setting(key, value)` | Nur `learning.weekly_goal` (1–50) und `growth.points` (0–100 je Schlüssel), protokolliert |

Fehlercodes: `RS424` = noch in Verwendung (Medium, Inhaltsart mit Übungen, Übungsart mit Antworten).

## Wichtige Funktionen (RPC)

| Funktion | Aufrufbar von | Prüfung |
|---|---|---|
| `my_roles()`, `my_permissions(school)` | authenticated | nur eigene |
| `admin_grant_role`, `admin_revoke_role` | authenticated | `users.manage_roles`; nie eigene Rollen; keine Zusatzrollen für Schülerkonten; keine Admin-Rollen für Demo-Konten |
| `admin_create_school` | authenticated | `schools.manage` (global) |
| `create_class`, `add_class_teacher` | authenticated | Lehrkraft der Schule bzw. Klasseneigentümer:in / `classes.manage_all` |
| `decide_join_request`, `remove_student_from_class` | authenticated | Klassenlehrkraft / `classes.manage_all` |
| `create_class_join_code`, `list_class_join_codes` | authenticated | Klassenlehrkraft; Liste ohne Klartext und ohne Hash |
| `create_student_access_code`, `create_parent_link_code` | authenticated | Lehrkraft einer **aktiven** Klasse der Person |
| `create_invitation` | authenticated | Lehrkraft-Einladung: `users.invite` für die Schule; andere Rollen: `users.manage_roles` |
| `redeem_invitation`, `redeem_parent_link_code` | authenticated | Rate-Limit je Konto; Schülerkonten ausgeschlossen; E-Mail-Bindung; Demo-Trennung |
| `check_class_code`, `register_student_join`, `consume_student_access_code`, `rate_limit_hit` | **nur service_role** (Next.js-Server) | Rate-Limit je pseudonymisierter Client-Adresse |
| `update_school` | authenticated | `schools.manage` (global) bzw. Schul-Admin der Schule |
| `update_class`, `set_class_archived`, `transfer_class` | authenticated | `private.can_manage_class` (Klassenlehrkraft, Schul-Admin, `classes.manage_all`); Archivieren widerruft Klassencodes |
| `delete_class(p_class, p_confirm_name)` | authenticated | Eigentümer:in oder `classes.manage_all`; nur archivierte Klassen (`55000`), exakter Name (`22023`) |
| `can_add_students`, `enroll_created_student` | authenticated | Klassenlehrkraft; Einschreibung nur für selbst angelegte, < 1 h alte Konten ohne Mitgliedschaft; Platzprüfung |
| `list_students(p_class)` | authenticated | nur Klassen, die die Person verwalten darf; liefert Stammdaten + Zugangsstatus (`disabled`/`code_open`/`no_access`/`active`), nie Inhalte |
| `create_student_access_codes`, `set_student_access`, `move_student`, `log_student_import` | authenticated | `private.can_manage_student` bzw. beide Klassen verwaltbar (gleiche Schule) |
| `admin_create_license`, `admin_create_license_codes`, `admin_update_license`, `admin_renew_license`, `admin_find_user` | authenticated | `licenses.manage` (global); `admin_find_user` nur Erwachsenen-Konten |
| `redeem_license_code` | authenticated | 5 Versuche/h je Konto; nicht für Schülerkonten; Demo-Trennung |
| `set_class_product`, `list_class_products` | authenticated | Klassenlehrkraft; nur mit nutzbarer Lizenz (eigene oder der Schule) |
| `collect_license_reminders` | **nur service_role** | für den späteren Versand (Phase 10) |

## Konten anlegen

`private.handle_new_user` (Trigger auf `auth.users`):
- übernimmt bei Schülerkonten, die eine Lehrkraft anlegt, `created_by` aus `raw_app_meta_data` (nur serverseitig setzbar); `pin_set_at` bleibt leer, bis die Schüler:in die PIN mit dem Einmalcode festlegt,
- legt `profiles` und `user_preferences` an,
- übernimmt `account_kind = 'student'`, `username`, `is_demo` **nur aus `raw_app_meta_data`** (nur serverseitig setzbar),
- übernimmt aus den selbst gewählten `raw_user_meta_data` ausschließlich die Rollen `parent` oder `private_participant`. Lehrkraft- und Admin-Rollen gibt es nur per Einladungscode bzw. Administration.

## Lokal testen (ohne Supabase)

```bash
npm run db:test    # temporärer PostgreSQL-16-Cluster + Supabase-Nachbildung + Migrationen + Seed + pgTAP
npm run db:types   # TypeScript-Typen aus dem Schema erzeugen
KEEP_DB=1 npm run db:test   # Cluster nach dem Lauf weiterlaufen lassen (Verbindungsbefehl wird ausgegeben)
```

`scripts/db/supabase-shim.sql` bildet nur nach, was Migrationen und Policies brauchen (Rollen `anon`/`authenticated`/`service_role`, `auth.users`, `auth.uid()`/`auth.jwt()`, `extensions`-Schema mit `pgcrypto`). Wie in neuen Supabase-Projekten gibt es **keine** automatischen Rechte für Objekte der Migrationen und keinen Standardwert für `auth.users.id`; `citext` aktiviert die erste Migration selbst.

### Gegen ein echtes Supabase-Projekt testen

```bash
SUPABASE_PROJECT_REF=<ref> SUPABASE_ACCESS_TOKEN=<sbp_…> npm run db:test:remote
```

Führt dieselben pgTAP-Tests über die Supabase-Management-API aus. Jede Datei läuft in einer Transaktion, die am Ende absichtlich abgebrochen wird – im Projekt bleibt nichts zurück (auch nicht pgTAP). Nur gegen Test-/Staging-Projekte mit fiktiven Daten. Stand 2026-12-14: Testprojekt (EU, `eu-west-1`, PostgreSQL 17) – 797/797 bestanden.

Mit Supabase CLI und Docker laufen dieselben Tests mit `supabase start` und `supabase test db`.

Voraussetzungen ohne Docker: PostgreSQL 16 mit `pgcrypto`, `citext` und `pgtap` sowie `pg_prove`.

## Seed

`supabase/seed.sql` enthält ausschließlich fiktive, als `[DEMO]` gekennzeichnete Daten: eine Demo-Schule, eine Lehrkraft, zwei Schüler:innen (eine bestätigt, eine angefragt), ein Elternkonto und eine Demo-Lizenz (School of Joy – Deutsch, 30 Plätze) für die Klasse Demo 7b (seit 65 Tagen freigeschaltet → Module 1–3 verfügbar). Module 1–3 enthalten `[DEMO]`-Einheiten (Video, Audio, Workbook, Übungen, Gruppenaufgabe, Lehrkraft-PDF); die Medienpfade `demo/...` müssen im Bucket nicht existieren. Die Konten haben kein Passwort. Für echtes Supabase füllt der Seed am Ende die Token-Spalten von `auth.users` (GoTrue erwartet leere Zeichenketten statt NULL). Nur lokal und im Testprojekt – niemals in Produktion einspielen.

## Umfragen, Feedback, Kalender (Phase 9a)

Migration `20261214000100_surveys_events.sql`. Rechte `surveys.manage`, `events.manage` (super_admin, content_manager, school_admin), `feedback.read` (super_admin, content_manager). Alle Tabellen mit RLS ohne Policies und ohne Tabellenrechte – nur RPCs.

| Tabelle | Inhalt |
|---|---|
| `surveys` | Bereich (`global`/`school`/`class`), Zielgruppe (Rollen), `is_anonymous` (CHECK: mit Schüler:innen immer anonym), Status, Zeitraum, Wiederholung, `is_demo` |
| `survey_questions` | Art, Text, Optionen (`[{id,label}]`), Skala, Pflicht |
| `survey_participations` | Umfrage + Runde + Person (ohne Zeitstempel) – verhindert Doppelantworten |
| `survey_responses` / `survey_answers` | Antwortbogen; anonym ohne `respondent_id` und ohne Datum |
| `feedback` | Ziel (App/Programm/Modul/Inhalt/Übung), Art, Bewertung 1–5, Text, **nur Rolle**, Status, Datum |
| `events` | Bereich/Zielgruppe, Kategorie, Zeit (≤ 14 Tage), Ort, `meeting_url` (nur https), Anmeldung/Plätze/Frist, Status |
| `event_registrations` | Anmeldung + Erinnerung (60/1440 Minuten) |

RPCs: `save_survey`, `set_survey_status`, `delete_survey`, `my_surveys`, `survey_form`, `submit_survey`, `managed_surveys`, `survey_results` (anonym: < 5 Antworten → keine Zahlen, Freitext erst ab 10, gemischt, ohne Datum), `survey_export` (nur namentlich, Audit), `my_organizer_scopes`, `submit_feedback`, `feedback_inbox`, `set_feedback_status`, `save_event`, `set_event_status`, `delete_event`, `event_calendar`, `event_detail`, `register_event`, `cancel_event_registration`, `set_event_reminder`, `event_participants`, `my_event_reminders`, `my_registered_events`. Hilfsfunktionen: `private.in_audience`, `audience_fits`, `can_organize`, `resolve_scope`, `survey_round`, `can_manage_survey`, `can_manage_event`, `event_visible`.

## Integrationen (Phase 10)

Migration `20261214000200_integrations.sql`. Neues Recht `notices.send` (super_admin global, school_admin eigene Schule). Alle Tabellen mit RLS ohne Policies und ohne Tabellenrechte – nur RPCs.

| Tabelle | Inhalt |
|---|---|
| `notifications` | Empfänger:in, Art (`kind`), Parameter (nur öffentliche Titel/Zahlen), interner Link, `dedupe_key` (unique je Person), gelesen |
| `notification_preferences` | je Person und Bereich (`learning`, `messages`, `events`, `licenses`, `projects`, `admin`): In-App/E-Mail/Push |
| `push_subscriptions` | Endpunkt (nur https), Schlüssel, höchstens 10 je Person |
| `private.delivery_queue` | E-Mail/Push-Aufträge (pending → sending → sent/failed/skipped), Ablauf nach 7 Tagen |
| `purchase_events` | Anbieter + externe ID (unique, Idempotenz), Ereignis, Produktkennung, Käufer-E-Mail (nach Zuordnung gelöscht), Status, Fehler, Lizenz, Testkauf |
| `moderation_ai_flags` | Beitrag/Kommentar, Kategorien, geprüft am/von – ohne Namen |

Erzeugt werden Hinweise ausschließlich in `private.notify_user` (Einstellungen, Doppelschutz, Warteschlange nur bei `private.can_receive_external`: bestätigte E-Mail, erwachsen, nicht Demo, aktiv). Auslöser: `on_message_insert`, `on_project_task`, `on_license_change`, `on_class_assignment`, `on_event_status`, `on_survey_status`.

RPCs für Angemeldete: `my_notifications`, `notification_unread_count`, `mark_notifications_read`, `my_notification_settings`, `set_notification_setting`, `save_push_subscription`, `delete_push_subscription`, `send_admin_notice`, `claim_my_purchases`, `purchase_event_log`, `retry_purchase_event`, `ignore_purchase_event`, `set_product_ref`, `integration_products` (alle vier mit `licenses.manage`), `ai_chat_status`, `ai_chat_begin` (Rate-Limit), `ai_flag_queue`, `dismiss_ai_flag`, `ai_flags_for` (`moderation.manage`). Nur Service-Rolle: `claim_deliveries`, `finish_delivery`, `push_targets`, `remove_push_endpoint`, `run_scheduled_jobs` (Lizenzablauf, Termin-Erinnerungen, neue Module), `cleanup_notifications`, `collect_expired_support_files`, `ingest_purchase_event`, `ai_moderation_enabled`, `ai_moderation_target`, `record_ai_flags`. KI-Schalter über `admin_set_setting` (`ai.chat_enabled`, `ai.chat_roles` ohne `student`, `ai.moderation_enabled`).

## Ersten Super-Admin einrichten

Rollen können nur von Personen mit `users.manage_roles` vergeben werden. Der erste Super-Admin wird deshalb einmalig im SQL-Editor des Supabase-Projekts (als `postgres`) eingetragen, nachdem sich die Person registriert und ihre E-Mail bestätigt hat:

```sql
insert into public.user_roles (user_id, role_key)
select id, 'super_admin' from auth.users where email = '<E-Mail-Adresse>';
```

Danach legt die Person unter `/admin` Schulen an und erstellt unter `/admin/users` Einladungscodes, z. B. für Lehrkräfte einer Schule.
