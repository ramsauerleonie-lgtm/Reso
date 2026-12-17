# TESTING – RESO | Resonanz Valley

Übersicht über alle automatisierten Prüfungen und den QA-Stand (Phasen 11–12). Projektregeln: `CLAUDE.md`.

## Testebenen

| Ebene | Befehl | Prüft |
|---|---|---|
| Statisch | `npm run lint`, `npm run typecheck`, `npx prettier --check src tests messages` | ESLint, TypeScript strict inkl. Routen-Typen, Formatierung |
| Unit (Vitest) | `npm test` | Kontraste (WCAG light/dark), Übersetzungen vollständig, Navigation je Rolle, Validierung (Zod), Verschlüsselung, Rich-Text/XSS, CSV-Schutz, Benachrichtigungstexte, KI-Sicherheitsregeln u. a. |
| Datenbank (pgTAP) | `npm run db:test` | RLS jeder Tabelle, Rollen, Mandanten- und Demo-Trennung, Codes (Hash/Ablauf/Rate-Limit), alle RPCs; temporäres PostgreSQL 16 mit Supabase-Nachbildung, ohne Docker |
| Datenbank gegen echtes Supabase | `npm run db:test:remote` (`SUPABASE_PROJECT_REF`, `SUPABASE_ACCESS_TOKEN`) | Dieselben pgTAP-Tests im Supabase-Testprojekt über die Management-API; jede Datei wird zurückgerollt, nichts bleibt zurück. Nur Test-/Staging-Projekte |
| Rollen-Durchgänge gegen das Supabase-Testprojekt | `REMOTE_APP_URL=… QA_PASSWORD=… npx playwright test -c playwright.remote.config.ts` | App muss bereits mit dem Testprojekt laufen; Passwort der Testumgebung nur per Umgebungsvariable |
| E2E ohne Datenbank | `npm run test:e2e -- --trace off` | Öffentliche Seiten, Navigation, Sprache, 404, Formularverdrahtung, geschützte Bereiche/Routen ohne Sitzung, axe WCAG 2.2 AA; iPhone 14 + Desktop |
| PWA (Phase 12) | `npm run test:pwa -- --trace off` | Produktions-Build: Service Worker speichert nur Programmdateien/Icons/Offline-Seite, Offline-Seite ohne Netz, Manifest, Apple-Icon, `noindex` |
| Konfiguration | `npm run check:env -- <datei>` | Produktionswerte vor dem Deployment (ohne Werte auszugeben) |
| QA-Stack (Phase 11) | `npm run test:stack -- --trace off` | Echte Anmeldung aller Rollen gegen lokale Datenbank, Durchgang aller erreichbaren Seiten, axe, Datenschutz- und Mandantenabläufe (siehe unten) |

## QA-Stack (`scripts/local-stack/`)

Nur für Tests und Entwicklung – **nie in Produktion verwenden**.

- `start.sh` legt einen temporären PostgreSQL-16-Cluster an (Port 54339), spielt die Supabase-Nachbildung, alle Migrationen, den Demo-Seed und `fixtures.sql` ein und startet `server.mjs` (Port 54400).
- `server.mjs` bildet die von der App genutzten Teile von Supabase nach: `/auth/v1` (Passwort, Auffrischen, Registrierung, Bestätigung, Benutzer, Abmelden, Admin-Benutzer inkl. Sperre) und `/rest/v1` (Abfragen mit Einbettung, Filtern, Sortierung, Zählung, Einfügen/Upsert/Ändern/Löschen, RPC). Jede Anfrage läuft in einer Transaktion mit `set local role` und `request.jwt.claims` – **RLS greift wie in Supabase**. Storage antwortet 400, Realtime wird nicht nachgebildet.
- Feste Test-Schlüssel (JWT HS256 mit Test-Geheimnis), fiktive Konten unter `@qa.reso.invalid`, Passwort `Reso-QA-2026!`, Schüler-PIN `482916`. Alle Namen tragen `[TEST]` oder `[DEMO]`.
- `fixtures.sql`: zweite, nicht-Demo-Schule „QA-Schule Nord [TEST]“ mit allen Admin-Untergruppen, Lehrkraft, Eltern, privater Teilnehmerin, Schülerin „Mia [TEST]“, Klasse „QA 6a“, Schul- und Privatlizenz.
- `screens.mjs <ausgabe> [basis]` erzeugt iPhone-14-Screenshots der Schüler-Screens für den Vergleich mit den Tafeln.
- Abweichungen zu echtem Supabase sind möglich (Fehlertexte, seltene PostgREST-Syntax). Vor dem Livegang einmal gegen ein echtes Supabase-Projekt prüfen (Phase 12).

### Tests (`tests/stack/`)
- `walkthrough.spec.ts`: 13 Konten (Schüler:in Demo/QA, Lehrkraft Demo/QA, Eltern Demo/QA, privat, Super-Admin, Inhalte, Support, Moderation, Schuladmin, Lizenzen) melden sich an und besuchen bis zu 70 interne Seiten. Fehler sind: HTTP ≥ 500, Fehlerseite, Dev-Fehleranzeige, `[object Object]`, unübersetzte Schlüssel, Konsolenfehler, axe-Verstöße (WCAG 2.2 AA, Desktop). Mobil (iPhone 14) und Desktop.
- `demo.spec.ts`: Demo-Zugang je Rolle (Anmelden ohne Passwort, Seiten, Beenden) und Ablehnung von Schreibversuchen.
- `flows.spec.ts` (Desktop):
  1. Check-in mit privater Notiz: nur für die Schülerin sichtbar – nicht für Lehrkraft, Eltern oder Support.
  2. Mandantentrennung: Lehrkraft der Demo-Schule kann Klasse, Schule und Schülerin der QA-Schule nicht öffnen.
  3. Lehrkraft legt Klasse an → Schüler:in tritt mit Klassencode bei → Lehrkraft bestätigt → Anmeldung mit Benutzername + PIN.
  4. Eltern sehen nur das verknüpfte Kind.

## Konventionen
- Neue Tabellen mit personenbezogenen Daten: pgTAP-Test für Rollen, Mandant und Demo.
- Neue Farbpaare in `tests/unit/contrast.test.ts`.
- Neue Seiten werden vom Durchgang automatisch erfasst, wenn sie verlinkt sind; sonst Startroute im Konto ergänzen.
- E2E-Locators: `.filter({ visible: true })` (versteckte Seiten im DOM, siehe `CLAUDE.md`).
