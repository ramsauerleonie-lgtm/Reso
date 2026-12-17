# RESO – Resonanz Valley

Bildungs-, Persönlichkeitsentwicklungs- und Community-Plattform (PWA).
*Einzigartigkeit entdecken. Miteinander wachsen. Selbstständig denken.*

> Status: Phasen 1–12 umgesetzt, noch nicht gegen ein echtes Supabase-Projekt in Betrieb genommen – siehe `PROJECT_STATUS.md`. Einsatz nur unternehmensintern. Kein produktives Deployment ohne ausdrückliche Freigabe.

**Voraussetzungen:** Node.js 22 (`.nvmrc`), npm. Für Datenbanktests zusätzlich PostgreSQL 16 mit pgTAP (siehe `TESTING.md`). Installation in Produktion: `DEPLOYMENT.md`.

## Schnellstart

```bash
npm install
cp .env.example .env.local   # Werte eintragen (ohne Supabase: Modus „nicht verbunden“)
npm run dev                  # http://localhost:3000/de
```

Für Check-ins und Reflexionsbuch wird `PRIVATE_CONTENT_KEYS` benötigt (siehe `.env.example`); ohne Wert sind die Textfelder deaktiviert.

Ohne Supabase-Werte laufen alle öffentlichen Seiten; Anmeldung und App-Bereiche zeigen den Hinweis „Noch nicht verbunden“. Einrichtung eines Supabase-Projekts: Migrationen aus `supabase/migrations/` einspielen (`supabase db push` bzw. `supabase start` lokal mit Docker), Werte in `.env.local` eintragen. Den ersten Super-Admin vergibt man einmalig per SQL (siehe `DATABASE.md`).

| Befehl | Zweck |
|---|---|
| `npm run dev` | Entwicklungsserver |
| `npm run build` / `npm start` | Produktions-Build / -Server |
| `npm run lint` | ESLint |
| `npm run typecheck` | Routen-Typen erzeugen + TypeScript |
| `npm test` | Unit-Tests (Vitest) |
| `npm run test:e2e -- --trace off` | E2E- und Barrierefreiheitstests (Playwright: mobil, Desktop, Modus „verbunden“ mit Testkonfiguration) |
| `npm run db:test` | Migrationen + pgTAP-Tests gegen temporäres PostgreSQL 16 (ohne Docker) |
| `npm run db:test:remote` | pgTAP-Tests gegen ein Supabase-Testprojekt (rollt alles zurück, siehe `DATABASE.md`) |
| `npm run testenv:prepare` | Lokales Ausprobieren gegen das Supabase-Testprojekt vorbereiten (siehe `TESTUMGEBUNG.md`) |
| `npm run test:stack -- --trace off` | QA-Durchgang aller Rollen gegen lokale Datenbank + Supabase-Nachbildung (siehe `TESTING.md`) |
| `npm run test:pwa -- --trace off` | PWA-Prüfung im Produktions-Build (Zwischenspeicher, Offline-Seite, Manifest) |
| `npm run check:env -- <datei>` | Produktionskonfiguration prüfen (zeigt nur Namen, nie Werte) |
| `npm run icons` | App-Icons aus dem Logo erzeugen (Originaldatei `public/brand/logo-mark.png`) |
| `npm run db:types` | TypeScript-Typen aus dem Datenbankschema erzeugen |

Interne Seiten in der Entwicklung:
- `/de/design-system` – Designsystem mit allen Komponenten (inkl. Video-/Audioplayer mit erzeugten `[DEMO]`-Medien)
- `/de/design-system/preview/{student|teacher|parent|private|admin}` – App-Shell je Rolle mit fiktiven Beispieldaten

## Dokumentation

| Dokument | Inhalt |
|---|---|
| `CLAUDE.md` | verbindliche Projektregeln (auch für künftige Claude-Code-Sitzungen) |
| `PROJECT_STATUS.md` | Stand, Entscheidungen, offene Punkte, fehlende Materialien |
| `ARCHITECTURE.md` · `DATABASE.md` | Aufbau der App, Datenmodell, RLS, RPCs |
| `SECURITY.md` · `PRIVACY.md` | Sicherheitsmaßnahmen · technische Datenschutz-Dokumentation |
| `DEPLOYMENT.md` | Installation, Updates, Backup und Wiederherstellung, Betrieb |
| `ADMIN_GUIDE.md` | Administrationsanleitung |
| `ABLEFY_INTEGRATION.md` | Stand der Kauf-Anbindung |
| `DESIGN_REFERENCE.md` · `DESIGN_SYSTEM.md` | Designvorlage, Designsystem |
| `TESTING.md` | Testebenen, QA-Stack |
