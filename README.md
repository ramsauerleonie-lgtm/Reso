# RESO – Resonanz Valley

Bildungs-, Persönlichkeitsentwicklungs- und Community-Plattform (PWA).
*Einzigartigkeit entdecken. Miteinander wachsen. Selbstständig denken.*

> Status: in Entwicklung – siehe `PROJECT_STATUS.md`. Kein produktiver Einsatz.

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
| `npm run test:stack -- --trace off` | QA-Durchgang aller Rollen gegen lokale Datenbank + Supabase-Nachbildung (siehe `TESTING.md`) |
| `npm run db:types` | TypeScript-Typen aus dem Datenbankschema erzeugen |

Interne Seiten in der Entwicklung:
- `/de/design-system` – Designsystem mit allen Komponenten (inkl. Video-/Audioplayer mit erzeugten `[DEMO]`-Medien)
- `/de/design-system/preview/{student|teacher|parent|private|admin}` – App-Shell je Rolle mit fiktiven Beispieldaten

## Dokumentation

`CLAUDE.md` (Projektregeln) · `PROJECT_STATUS.md` · `ARCHITECTURE.md` · `DATABASE.md` · `SECURITY.md` · `ADMIN_GUIDE.md` · `DESIGN_REFERENCE.md` · `DESIGN_SYSTEM.md` · `TESTING.md`
Weitere Dokumente (PRIVACY, ABLEFY_INTEGRATION, DEPLOYMENT) entstehen in den jeweiligen Phasen.
