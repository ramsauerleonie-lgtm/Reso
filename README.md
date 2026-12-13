# RESO – Resonanz Valley

Bildungs-, Persönlichkeitsentwicklungs- und Community-Plattform (PWA).
*Einzigartigkeit entdecken. Miteinander wachsen. Selbstständig denken.*

> Status: in Entwicklung – siehe `PROJECT_STATUS.md`. Kein produktiver Einsatz.

## Schnellstart

```bash
npm install
npm run dev          # http://localhost:3000/de
```

| Befehl | Zweck |
|---|---|
| `npm run dev` | Entwicklungsserver |
| `npm run build` / `npm start` | Produktions-Build / -Server |
| `npm run lint` | ESLint |
| `npm run typecheck` | Routen-Typen erzeugen + TypeScript |
| `npm test` | Unit-Tests (Vitest) |
| `npm run test:e2e -- --trace off` | E2E- und Barrierefreiheitstests (Playwright, mobil + Desktop) |

Interne Seiten in der Entwicklung:
- `/de/design-system` – Designsystem mit allen Komponenten
- `/de/design-system/preview/{student|teacher|parent|private|admin}` – App-Shell je Rolle mit fiktiven Beispieldaten

## Dokumentation

`CLAUDE.md` (Projektregeln) · `PROJECT_STATUS.md` · `ARCHITECTURE.md` · `DESIGN_REFERENCE.md` · `DESIGN_SYSTEM.md`
Weitere Dokumente (DATABASE, SECURITY, PRIVACY, ABLEFY_INTEGRATION, ADMIN_GUIDE, DEPLOYMENT, TESTING) entstehen in den jeweiligen Phasen.
