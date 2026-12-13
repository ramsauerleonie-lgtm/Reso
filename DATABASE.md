# DATABASE – RESO | Resonanz Valley

Stand: Phase 3 (2026-12-13). Quelle der Wahrheit sind die Migrationen in `supabase/migrations/`. TypeScript-Typen werden daraus erzeugt (`npm run db:types` → `src/lib/supabase/database.types.ts`).

## Grundsätze

- **RLS überall:** Jede Tabelle in `public` hat Row Level Security. Ein Test (`010-security-baseline.sql`) schlägt fehl, sobald eine Tabelle ohne RLS hinzukommt.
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
| `schools` | Mitglieder, Schul-Admins, Admins mit `schools.manage`/`users.read` | `admin_create_school`; Stammdaten mit `schools.manage` |
| `school_memberships` | eigene; Schul-Admins; Lehrkräfte sehen Lehrkräfte der Schule und ihre eigenen Schüler:innen | nur über RPCs/Einladungen |
| `classes` | Klassenlehrkräfte, Schul-Admins, eigene Klasse (Schüler:in, auch angefragt) | `create_class`; Name/Stufe/Schuljahr/Archivierung durch Klassenlehrkräfte |
| `class_teachers` | Lehrkräfte der Klasse, aktive Schüler:innen der Klasse | `create_class`, `add_class_teacher` |
| `class_memberships` | eigene; Klassenlehrkräfte; Schul-Admins | `register_student_join` (Server), `decide_join_request`, `remove_student_from_class` |
| `parent_student_links` | Elternteil, Kind, Admins mit `users.read` | `redeem_parent_link_code`, `revoke_parent_link` |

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

## Konten anlegen

`private.handle_new_user` (Trigger auf `auth.users`):
- legt `profiles` und `user_preferences` an,
- übernimmt `account_kind = 'student'`, `username`, `is_demo` **nur aus `raw_app_meta_data`** (nur serverseitig setzbar),
- übernimmt aus den selbst gewählten `raw_user_meta_data` ausschließlich die Rollen `parent` oder `private_participant`. Lehrkraft- und Admin-Rollen gibt es nur per Einladungscode bzw. Administration.

## Lokal testen (ohne Supabase)

```bash
npm run db:test    # temporärer PostgreSQL-16-Cluster + Supabase-Nachbildung + Migrationen + Seed + pgTAP
npm run db:types   # TypeScript-Typen aus dem Schema erzeugen
KEEP_DB=1 npm run db:test   # Cluster nach dem Lauf weiterlaufen lassen (Verbindungsbefehl wird ausgegeben)
```

`scripts/db/supabase-shim.sql` bildet nur nach, was Migrationen und Policies brauchen (Rollen `anon`/`authenticated`/`service_role`, `auth.users`, `auth.uid()`/`auth.jwt()`, `extensions`-Schema, Supabase-Standardrechte). Die Grants sind bewusst so großzügig wie bei Supabase, damit die Tests den ungünstigsten Fall prüfen. Die Nachbildung ersetzt **keinen** Test gegen ein echtes Supabase-Projekt (siehe `PROJECT_STATUS.md`).

Mit Supabase CLI und Docker laufen dieselben Tests mit `supabase start` und `supabase test db`.

Voraussetzungen ohne Docker: PostgreSQL 16 mit `pgcrypto`, `citext` und `pgtap` sowie `pg_prove`.

## Seed

`supabase/seed.sql` enthält ausschließlich fiktive, als `[DEMO]` gekennzeichnete Daten: eine Demo-Schule, eine Lehrkraft, zwei Schüler:innen (eine bestätigt, eine angefragt) und ein Elternkonto. Die Konten haben kein Passwort. Niemals in Produktion einspielen.

## Ersten Super-Admin einrichten

Rollen können nur von Personen mit `users.manage_roles` vergeben werden. Der erste Super-Admin wird deshalb einmalig im SQL-Editor des Supabase-Projekts (als `postgres`) eingetragen, nachdem sich die Person registriert und ihre E-Mail bestätigt hat:

```sql
insert into public.user_roles (user_id, role_key)
select id, 'super_admin' from auth.users where email = '<E-Mail-Adresse>';
```

Danach legt die Person unter `/admin` Schulen an und erstellt unter `/admin/users` Einladungscodes, z. B. für Lehrkräfte einer Schule.
