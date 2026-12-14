# ARCHITECTURE – RESO | Resonanz Valley

> Phase 1: geplante Architektur, fortgeschrieben in Phase 3 (umgesetzter Stand in §10). Wird in den Folgephasen weitergeführt.

## 1. Stack

| Bereich | Wahl | Begründung |
|---|---|---|
| Framework | Next.js (App Router), React, TypeScript strict | Server Components für datenschutzsensible Abfragen, Server Actions für Mutationen |
| Styling | Tailwind CSS + CSS Design Tokens (`src/styles/tokens.css`) | Tokens sind Single Source of Truth, Tailwind referenziert nur Variablen |
| Komponenten | shadcn/ui (Radix) als technische Basis, vollständig auf RESO-Tokens umgestylt | Barrierefreie Primitives (Dialog, Switch, RadioGroup, Tabs) |
| Icons | lucide-react, Strichstärke 1.75 | entspricht den feinen Linien-Icons der Vorlage |
| Backend | Supabase: Postgres, Auth, Storage (private Buckets), Realtime | RLS als zweite Verteidigungslinie neben serverseitigen Prüfungen |
| Validierung | Zod an jeder Systemgrenze (Server Actions, Route Handler, Webhooks, Importe) | |
| i18n | next-intl, Routen `/{locale}/…`, `de` Standard, `en` | App-Sprache ≠ Programmsprache (getrennte Felder) |
| Charts | Recharts | Fortschritt, Kalender-Trends, Auswertungen |
| Tests | Vitest (Unit/Integration), Playwright (E2E, Mobile-Viewports), pgTAP/SQL-Tests für RLS | |
| PWA | Web App Manifest + Service Worker (Serwist) | Offline nur für freigegebene, unkritische Inhalte |

## 2. Verzeichnisstruktur (geplant)

```
src/
  app/[locale]/
    (public)/            Start, Rollenauswahl, Demo, Login, Registrierung, Codes, Rechtliches
    (onboarding)/        Schüler-Onboarding (4 Schritte), Lehrkraft-/Eltern-Onboarding
    (app)/               authentifizierte App, rollenabhängige Shell (Bottom-Tabs / Sidebar)
      today/ checkin/ programs/ library/ exercises/ progress/ notifications/ tasks/
      saved/ downloads/ profile/ settings/ community/ messages/ projects/ assistant/ events/ help/
      teach/             Lehrkräfte: dashboard, classes, students, access, products, materials, analytics
      family/            Eltern: home, progress, programs, children
    (admin)/admin/       Admin & CMS
  app/api/               Route Handler: webhooks/ablefy, media/signed-url, export, cron
  components/ui/         Designsystem
  components/<feature>/  Feature-Komponenten
  features/<feature>/    Server Actions, Queries, Zod-Schemas, Domain-Logik
  lib/supabase/          Server-/Browser-Clients, generierte Typen
  lib/auth/              Session, Rollen- und Berechtigungsprüfung (`requirePermission`)
  lib/ai/                austauschbare Provider-Schnittstelle (no-op Standard)
  i18n/ messages/de.json messages/en.json
supabase/
  migrations/            SQL-Migrationen inkl. RLS
  seed/                  ausschließlich fiktive, als DEMO gekennzeichnete Daten
  tests/                 RLS-/Mandantentests
```

## 3. Rollen & Berechtigungen

- Rollen: `admin` (mit Untergruppen super_admin, content_manager, support, moderator, school_admin, license_manager), `teacher`, `student`, `parent`, `private_participant`.
- Rollen liegen in `user_roles` (scoped: global / school), nie in `profiles` und nie im client-beschreibbaren `user_metadata`.
- Berechtigungen als `permissions`-Tabelle (`licenses.manage`, `content.publish`, …), geprüft serverseitig via `requirePermission()` **und** per RLS-Hilfsfunktionen (`auth.has_permission(text)`, `auth.is_teacher_of_class(uuid)`, `auth.same_school(uuid)`), alle `security definer` mit festem `search_path`.
- Admins erhalten **keinen** generellen Lesezugriff auf `reflections`, `emotional_checkins`, `development_entries`, private `exercise_responses`, private Nachrichten. Diese Tabellen haben ausschließlich Owner-Policies plus explizite, einzeln protokollierte Freigaben (`content_shares`).

## 4. Mandantentrennung

Jede personenbezogene Zeile ist über `school_id` (direkt oder über `class_id`) einer Schule zugeordnet oder gehört einem privaten Konto. RLS-Policies erzwingen `same_school`. Demo-Daten liegen in einem eigenen Mandanten `is_demo = true`; Demo-Konten können nur Demo-Mandanten sehen (Policy-Bedingung), und Demo-Sitzungen sind schreibgeschützt bzw. werden periodisch zurückgesetzt.

## 5. Schülerzugang (Phase 1 – überholt, siehe §10 und `SECURITY.md`)

1. Lehrkraft erstellt Klasse → Klassencode `XXX-XX-XXXX` (zufällig, Ablauf, Platzlimit, rate-limitiert).
2. Variante A (Vorlage): Schüler:in gibt Klassencode ein, wählt Alias/Benutzername/PIN → Konto im Status `pending`, Lehrkraft bestätigt.
   Variante B (Prompt): Lehrkraft erzeugt persönliche Einmalcodes; Klassencode nur als Wegweiser.
3. Supabase Auth ohne E-Mail: synthetische, nicht zustellbare Login-Kennung `{username}@students.invalid` + Passwort/PIN (Argon2/bcrypt durch Supabase). PIN mindestens 6 Ziffern empfohlen + Lockout.
4. Einmalcodes werden nur gehasht gespeichert (SHA-256 + Pepper), Klartext genau einmal angezeigt.

## 6. Datenmodell

Vollständiges Schema in `DATABASE.md` (Phase 3). Zusätzlich zur Liste im Master-Prompt aus der Vorlage abgeleitet: `articles`, `article_translations`, `topics`, `article_topics`, `assignments`, `assignment_progress`, `user_goals`, `sharing_preferences`, `content_shares`, `share_access_log` (Zugriffsverlauf), `offline_downloads` (nur Metadaten), `media_progress`.

## 7. Ablefy

Nur dokumentierte Schnittstellen (Phase 10, nach Prüfung der offiziellen Doku). Bis dahin: Adapter-Interface `LicenseProvider` mit Implementierung `ManualActivationCodeProvider`; Webhook-Endpunkt mit Signaturprüfung, Idempotenz über `webhook_events.external_id` (unique).

## 8. KI

`AIProvider`-Interface (chat, moderate). Standard: `NoopProvider` → App voll funktionsfähig ohne KI. Private Reflexionen und Check-ins werden nie an Provider übergeben.

## 9. Offline

Service Worker cacht App-Shell, öffentliche Assets und ausdrücklich als `offline_allowed` markierte Medien. Keine Check-ins, Reflexionen, Nachrichten, Klassenlisten im Cache. Beim Abmelden werden Caches geleert.

## 10. Umgesetzt in Phase 3

```
src/
  proxy.ts                     Locale-Routing + Sitzungsauffrischung + optimistische Weiterleitung
  lib/env.ts, env.server.ts    Konfiguration (Zod); Modus „nicht verbunden“ ohne Supabase-Werte
  lib/supabase/                server.ts (RLS), admin.ts (Service-Rolle, server-only), client.ts, proxy.ts, database.types.ts
  lib/auth/session.ts          Data Access Layer: getCurrentUser, requireUser, requireRole, appUser
  lib/auth/student-credentials.ts  Schüler-E-Mail (.invalid) + Passwortableitung aus PIN
  lib/security/                signierte Tokens, pseudonymer Client-Schlüssel
  lib/validation/auth.ts       gemeinsame Zod-Schemas
  features/auth/               Server Actions (Erwachsene, Schüler:innen), Formulare, Beitritts-Token
  features/onboarding/         4 Schritte (Datenschutz, Teilen, Ziele, Bereit)
  features/classes/            Klassen, Klassencode, Beitrittsanfragen, Einmal-/Eltern-Codes
  features/family/             Kind per Eltern-Code verbinden
  features/admin/              Schulen anlegen, Einladungen erstellen
  features/app/                AuthedAppShell, RoleGate, Platzhalter
  app/[locale]/
    login, login/student, login/student/reset, register, register/check-email,
    forgot-password, reset-password, activate, auth/callback (Route Handler), demo,
    join, join/confirm, join/profile, onboarding/{privacy,sharing,goals,ready}
    (app)/layout.tsx           Sitzung, Rolle, Onboarding erzwingen; AppShell
    (app)/(learn)/…            today, programs, library, progress (student/private)
    (app)/teach/…              teacher · (app)/family/… parent · (app)/admin/… admin
    (app)/profile, notifications, settings, help   alle Rollen
supabase/
  config.jsonc, migrations/, seed.sql, tests/database/ (pgTAP)
scripts/db/                    lokaler Datenbanktest ohne Docker
```

Abweichungen vom Plan in §2: keine Route-Gruppen `(public)`/`(onboarding)`/`(admin)` – öffentliche Seiten liegen direkt unter `[locale]`, der Admin-Bereich unter `(app)/admin`, damit alle angemeldeten Bereiche dieselbe Shell nutzen. RLS-Hilfsfunktionen liegen im Schema `private` (nicht `auth`, das von Supabase verwaltet wird).

Mit `cacheComponents` werden Sitzung und Cookies nur innerhalb von `<Suspense>` gelesen; Zeitabfragen nach `await io()`. Ohne Supabase-Konfiguration entscheidet `getCurrentUser` erst zur Anfragezeit (`connection()`), damit keine statische Weiterleitung entsteht.

## 11. Umgesetzt in Phase 4 – Schulverwaltung

```
src/
  lib/validation/school.ts         Zod-Schemas (Klassen, Schulen, Schüler:innen, Import, Lizenzen)
  lib/qr/qr.ts                     QR-Code als SVG-Data-URL (serverseitig, Paket qrcode)
  lib/browser/download.ts          Datei-Download im Browser (CSV)
  components/ui/copy-button.tsx
  features/classes/                Klassen anlegen/bearbeiten/archivieren/übertragen/löschen, Tabs, Abfragen
  features/students/               Anlegen (Service-Rolle, server-only), Import-Parser, Codes, Verwaltung
  features/licenses/               Lizenzen (Admin), Einlösen, Produktfreischaltung je Klasse
  features/admin/                  Schulen (Stammdaten), Einladungen
  app/[locale]/(app)/
    teach, teach/classes, teach/classes/[classId] (?tab=overview|students|access|products|settings),
    teach/classes/[classId]/import, teach/students, teach/products,
    licenses, admin/licenses, admin/licenses/[licenseId], admin/schools, admin/schools/[schoolId]
```

- **Schülerkonten anlegen:** `createStudents` (server-only) legt Auth-Konten mit der Service-Rolle an (parallel 4), schreibt sie über `enroll_created_student` mit den Rechten der Lehrkraft ein (RLS) und erzeugt Einmalcodes. Scheitert die Einschreibung, wird das Konto sofort wieder gelöscht.
- **Import:** CSV wird selbst geparst (Trennzeichen-Erkennung, BOM, Anführungszeichen); XLSX über `read-excel-file` (dynamisch geladen, nur im Browser). Kein XLSX-Export (das geprüfte Paket hatte eine bekannte Schwachstelle in einer Abhängigkeit).
- **Klassen-Tabs** sind Links (`?tab=`), damit jede Ansicht serverseitig mit RLS gerendert wird.
- **Lizenzlogik** liegt vollständig in der Datenbank (Status, Plätze, Zugriff); die Oberfläche zeigt nur an.

## 12. Umgesetzt in Phase 5 – Programme

```
src/
  features/programs/
    definitions.ts                 Übungstypen, Zod-Definitionen und Antwortprüfung
    queries.ts                     server-only Abfragen (RLS): Programme, Module, Inhalte, Merkliste, Statistik
    actions.ts                     Fortschritt, Antworten, Notizen, Merkliste (Server Actions)
    media-utils.ts                 Zeitformat, Fortsetzen, Medien-URL
    components/                    Video-/Audioplayer, Workbook, Übungsfelder (Autosave), Verlaufsdiagramm
  app/api/media/[contentId]/route.ts   Lizenzgeprüfte Weiterleitung auf signierte URLs
  app/[locale]/(app)/
    programs, programs/discover, programs/[slug], programs/[slug]/modules,
    programs/[slug]/modules/[position], programs/[slug]/modules/[position]/[contentId],
    saved, (learn)/progress, (learn)/today
```

- **Fortschritt:** Player speichern die Position gedrosselt (alle 15 s, bei Pause und beim Verlassen der Seite), Abschluss am Ende oder per Schaltfläche. Nur Lernende mit eigenem Zugang erzeugen Fortschritt; die Lehrkraft-Vorschau nicht.
- **Autosave:** Übungen 900 ms nach der letzten Eingabe und beim Verlassen; Notizen beim Verlassen des Feldes. Statusanzeige „Gespeichert“.
- **Übungsdefinitionen** sind JSON je Sprache; ungültige Definitionen werden nicht angezeigt. Der Übungs-Builder (Phase 9) erzeugt dieselbe Struktur.
- **Statistik** kommt aus einer Datenbankfunktion (Zeitzone Europe/Berlin), Diagramm mit Recharts und Tabellenansicht.

## 13. Umgesetzt in Phase 6 – Persönliche Entwicklung

```
src/
  lib/crypto/private-content.ts   AES-256-GCM, Schlüsselring, Bindung an Person/Feld (server-only)
  features/growth/
    schemas.ts                    Zod (Check-in, Reflexionsbuch, Ziele, Stärken), Datums-/Mittelwert-Hilfen
    queries.ts                    server-only, RLS; entschlüsselt nur für die Eigentümer:in bzw. per Freigabe
    actions.ts                    Speichern (verschlüsselt), Teilen/Widerruf, Ziele, Stärken, Öffnen für Lehrkräfte
    components/                   Check-in-Assistent, Freigabe-Panel, Kalender-/Auswertungsbausteine, Ziele, Abzeichen
  app/[locale]/(app)/
    (learn)/checkin, (learn)/growth/*, (learn)/progress/{calendar,checkins,entries/[id]},
    profile/privacy, teach/shared
```

- Suche im Reflexionsbuch läuft im Browser über die entschlüsselte eigene Liste (Datenbank kennt nur Chiffrat).
- Lehrkraft-Abrufe sind Server Actions statt Seitenaufrufe, damit Link-Vorabladen keine Protokolleinträge erzeugt.
- Punkte/Abzeichen werden bei jedem Aufruf aus Ereignissen berechnet (keine speicherbare, manipulierbare Punktzahl).

## 14. Umgesetzt in Phase 7 – Community & Nachrichten

```
src/features/community/
  schemas.ts      Zod, Konstanten (Reaktionen, Meldegründe, Regeln, Grenzen)
  queries.ts      server-only, ausschließlich RPCs
  actions.ts      Server Actions mit Fehlerschlüsseln (rulesRequired, restricted, limitReached …)
  components/     Beitragskarte, Composer, Kommentare, Regeln, Chat (Realtime), Moderation, Gruppenformulare
src/app/[locale]/(app)/
  community/{[groupId]/{settings,posts/[postId]/edit},new,rules,saved}, messages/{new,[id]}, moderation, notifications
```

- Ungelesen-Zähler kommen aus `my_community_status` im App-Layout (Fehler → keine Zähler, Seite lädt trotzdem).
- Chat: Supabase Realtime `postgres_changes` auf `messages` (RLS) als Auslöser, Inhalte werden immer über die Server Action neu geladen; zusätzlich Abfrage alle 20 s.
- Zeitangaben absolut (`format.dateTime`, Europe/Vienna), um Hydration-Abweichungen zu vermeiden.

## 15. Umgesetzt in Phase 7a – Projekte

```
src/features/projects/
  schemas.ts      Zod, Themen, Status, Grenzen, https-Prüfung, Fortschritt
  queries.ts      server-only, ausschließlich RPCs
  actions.ts      Server Actions (Fehlerschlüssel notAllowed, restricted, limitReached, confirmMismatch …)
  components/     Projektkarte, Formulare, Aufgaben/Meilensteine, Team/Material, Austausch, Ergebnisse/Präsentation, Ideen, Partnerschaften
src/app/[locale]/(app)/
  projects/{new,ideas,[projectId]/{settings,results/new},results/[resultId]/edit}, admin/projects
```

- Projektseite mit Reitern über `?tab=` (Server-Rendering, nur der aktive Reiter lädt Kommentare/Ergebnisse/Kandidat:innen).
- Präsentationsmodus rein clientseitig aus Textabschnitten (Tastatur ← →); keine Dateien bis zur Medienprüfung.

## 16. Umgesetzt in Phase 8 – Eltern und private Teilnehmer:innen

```
src/features/family/
  schemas.ts      Zeiträume, Kindauswahl (?child=), Datums-/Prozenthilfen
  queries.ts      server-only: my_children, child_progress, parent_materials, Impuls, Transparenz, Material (RLS)
  actions.ts      Eltern-Code einlösen, Verbindung lösen
  components/     Kindauswahl, Programmfortschritt, Wochen-Diagramm (Recharts + Tabelle), Lösen-Dialog, Transparenz
src/app/[locale]/(app)/family/{progress,programs,children,materials/[contentId]}
```

- Kindauswahl und Zeitraum als Links (`?child=`, `?weeks=`) – serverseitig gerendert, ohne Client-Zustand.
- Wochen-Diagramm: eine Reihe (Navy), keine Legende, Tooltip, Tabellenansicht; nur Wochenwerte.
- Eltern nutzen nicht die `/programs`-Routen (Lernbereich); Materialien haben eine eigene Leseansicht ohne Fortschrittsspeicherung.
- Navigation: `SECONDARY_NAV` mit `roles`; `secondaryNavFor(role)` blendet Community/Nachrichten/Projekte für private Teilnehmer:innen aus; Layouts von `/community` und `/messages` prüfen `COMMUNITY_ROLES`.

## 17. Umgesetzt in Phase 9 – Administration

```
src/lib/rich-text/parse.ts            Formatierung (Markdown-Teilmenge) → Blöcke/Inline; nur https-Links, Bilder nur media:<uuid>
src/components/ui/rich-text.tsx       Darstellung ausschließlich als React-Elemente (nie HTML)
src/components/ui/select-field.tsx    native Auswahlliste (aus Projekten verschoben)
src/app/api/files/[id]/route.ts       Bilder in Inhalten, Programmcover, Redaktionsvorschau, Support-Anhänge (Prüfung → signierte URL, no-store)
src/features/cms/
  schemas.ts      Zod (Programm/Modul/Inhalt/Übung/Reihenfolge/Status/Upload/Impuls), Medienarten und -grenzen (= DB)
  queries.ts      server-only: Programme, Module, Inhalte, Medien, Fassungen, Impulse, Rechte
  actions.ts      cms_* RPCs, Upload: cms_create_media → signierte Upload-URL → Prüfung im Speicher → cms_media_ready
  components/     Sortierliste (Ziehen + Tasten), Sprachreiter, Status, Formulare, Texteditor, Medienauswahl/-upload,
                  Übungs-Builder, Fassungen, Medienbibliothek, Impulse
src/features/support/   schemas, faq (Hilfe je Rolle), queries, actions (Tickets, Antworten, Anhänge), Formulare/Ansichten
src/features/admin/     queries (Rechte, Suche, Details, Kennzahlen, Einstellungen), user-actions, user-admin (Rollen, Sperre, Einstellungen)
src/app/[locale]/(app)/admin/{content/…,users/[userId],support/[ticketId],settings}
src/app/[locale]/(app)/help/{support,support/[ticketId]}
```

- Admin-Seiten prüfen zusätzlich zur Rolle `admin` das konkrete Recht (`my_permissions`) und zeigen sonst „Keine Berechtigung“; verbindlich prüfen die RPCs.
- Uploads gehen direkt vom Browser in den privaten Bucket (signierte Upload-URL mit Service-Rolle, nur nach erfolgreicher DB-Prüfung); der Server bestätigt erst, wenn die Datei im Speicher liegt. Speicherpfade verlassen den Server nie.
- Übersetzungen werden je Sprache gepflegt (Reiter), leere Sprachen nicht gespeichert; Übungsdefinitionen nutzen dieselben Schemas wie die Lernansicht (`definitionSchemas`).
- Sortieren: HTML5-Drag-and-Drop plus gleichwertige Tasten „Nach oben/unten“ mit Live-Ansage; gespeichert wird die vollständige Reihenfolge (`cms_reorder`).

## 18. Umgesetzt in Phase 9a – Umfragen, Feedback, Kalender

- `src/features/events/` – `schemas.ts` (Kategorien, Zielgruppen je Bereich, https-Prüfung, Monatsbereiche), `ics.ts` (RFC-5545-Export ohne Teilnehmende), `organizer.ts` (`my_organizer_scopes` für Umfragen und Veranstaltungen), `queries.ts`, `actions.ts`, Komponenten `scope-picker` (gemeinsam mit Umfragen), `event-form`, `event-actions`, `event-list`, `reminders` (`UpcomingHints` auf Heute/Benachrichtigungen).
- `src/features/surveys/` – `schemas.ts` (Fragen, Antworten, Mindestzahlen, CSV-Zusammenfassung), `queries.ts`, `actions.ts`, Komponenten `survey-builder`, `survey-response`, `survey-results` (Recharts, Tabellenansicht, CSV im Browser), `survey-manage`.
- `src/features/feedback/` – `FeedbackButton` (Dialog), `getFeedbackInbox`, Statuswahl.
- Routen: `/events`, `/events/new`, `/events/[id]`, `/events/[id]/edit`, `/surveys`, `/surveys/new`, `/surveys/[id]`, `/surveys/[id]/edit`, `/surveys/[id]/results`, `/admin/feedback`, Route Handler `/api/calendar/[id|mine]`.
- Navigation: `SECONDARY_NAV` um Kalender und Umfragen ergänzt (Desktop); mobil über das Profil.

## 19. Umgesetzt in Phase 10 – Integrationen

- `src/lib/integrations/` (nur Server): `config.ts` (SMTP, VAPID, `CRON_SECRET`, Testmodus, KI – jeweils nur aktiv, wenn vollständig konfiguriert), `mailer.ts` (nodemailer, reiner Text, TLS), `push.ts` (web-push, Nutzlast ohne Inhalt), `dispatch.ts` (Texte über next-intl in der Sprache der Person, Warteschlange abarbeiten), `cron.ts` (Aufträge `dispatch`/`scheduled`/`cleanup`), `purchases.ts` (normalisiertes Kaufereignis, Adapter-Interface `PurchaseAdapter` – derzeit ohne Adapter, Testmodus).
- Route Handler: `/api/cron/[job]` (GET/POST, Bearer-Geheimnis), `/api/webhooks/purchases/[provider]` (501 ohne Adapter).
- `src/lib/ai/`: `AiProvider`-Interface (`chat`, `classify`), `anthropic.ts` (offizielles SDK, Ausweichmodell bei Ablehnung, strukturierte Ausgabe für Moderation), `safety.ts` (Systemprompt mit festen Regeln, Gesprächsgrenzen), `moderation.ts` (Hintergrundprüfung per `after()` nach dem Veröffentlichen). Ohne Anbieter liefert `getAiProvider()` `null`; alle Oberflächen blenden die Funktion dann aus.
- `src/features/notifications/` (Liste, Einstellungen, Push-Gerät), `src/features/integrations/` (Lizenzverbindung, Admin-Integrationen, Testkäufe, Mitteilungen, KI-Einstellungen, KI-Hinweise), `src/features/assistant/` (Chat, Verlauf nur im Browser).
- Routen: `/notifications` (erweitert), `/settings`, `/settings/notifications`, `/assistant`, `/admin/integrations`, `/admin/notices`; `/licenses` mit Verbindungskarte; `/moderation` mit KI-Prüfliste.
- Push lief zunächst über `public/push-sw.js`; seit Phase 12 übernimmt `public/sw.js` Push und PWA (§21).
- Abschnitte §7 (Ablefy) und §8 (KI) oben beschreiben die ursprüngliche Planung; maßgeblich ist dieser Abschnitt.

## 20. Umgesetzt in Phase 11 – QA
- Lokaler QA-Stack (`scripts/local-stack/`): Supabase-Nachbildung (Auth + PostgREST-Teilmenge) über PostgreSQL mit RLS, nur für Tests. Rollen-Durchgänge und Datenschutzabläufe in `tests/stack/` (`TESTING.md`).
- Muster: Seiten mit Daten in eigener Suspense; `connection()` vor Sitzungsprüfung und Supabase-Client.

## 21. Umgesetzt in Phase 12 – PWA und Produktionsvorbereitung
- **Manifest** `src/app/manifest.ts` (Start `/home` → `src/app/[locale]/home/page.tsx` leitet je Rolle weiter), Icons `public/icons/` aus `scripts/pwa/icons.mjs` (Logo-Platzhalter), Favicon `src/app/favicon.ico`.
- **Service Worker** `public/sw.js`: Cache-first nur für `/_next/static/` und `/icons/`, Seitenaufrufe Netz-only mit Offline-Fallback `public/offline.html`, sonst keine Eingriffe; Push/Benachrichtigungsklick. Versionierte Caches (`VERSION`), Aktivierung erst nach Bestätigung (`SKIP_WAITING`). In der Entwicklung `?cache=0` (kein Zwischenspeicher).
- **Client** `src/lib/browser/service-worker.ts` (Registrierung, Installationsangebot), `src/components/pwa/pwa-provider.tsx` (Registrierung nur im Produktions-Build, stündliche/sichtbarkeitsabhängige Update-Prüfung, Hinweis „Neue Version verfügbar“), `src/components/pwa/install-card.tsx` (in `/settings`).
- **Produktionskonfiguration** `next.config.ts`: zusätzliche Header (CSP ohne Skript-Regeln: `frame-ancestors`, `base-uri`, `form-action`, `object-src`; HSTS; COOP; `X-Robots-Tag: noindex`), `robots.ts` sperrt alles, `NEXT_OUTPUT=standalone` für `Dockerfile`. `scripts/check-env.mjs` prüft die Produktionswerte.
- Tests: `tests/pwa/` gegen Produktions-Build (`npm run test:pwa`).
- Bewusst nicht umgesetzt: Offline-Lerninhalte (Entscheidung offen), Nonce-basierte Skript-CSP (würde statisches/teilweises Vorab-Rendern verhindern).

