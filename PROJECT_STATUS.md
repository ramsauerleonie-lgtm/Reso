# PROJECT_STATUS – RESO | Resonanz Valley

**Aktuelle Phase:** 2 – Designsystem (abgeschlossen) · nächste: 3 – Technische Grundlage · Stand 2026‑12‑13

## Abgeschlossen
- Designvorlage analysiert: `03 – Design – Reso.docx` mit 11 Tafeln / 44 Screens, alle visuell geprüft, Farben per Pixelmessung verifiziert.
- Zuordnung Tafel → Screen → Funktion → Route: `DESIGN_REFERENCE.md`.
- Architekturplan: `ARCHITECTURE.md`. Projektregeln: `CLAUDE.md`.
- Lokales Git-Repository angelegt (`main`), noch ohne Remote.

### Phase 2 – Designsystem
- Next.js 16.5 (App Router, Cache Components, Turbopack), TypeScript strict, Tailwind 4, Radix (shadcn-Muster), Lucide.
- Design-Tokens light/dark (`src/styles/tokens.css`), Roboto lokal gebündelt (Schriftwahl per Rendervergleich belegt).
- 25 UI-Komponenten, Modul- und Programmkarte, 4 SVG-Programmszenen, Logo-Platzhalter. Details: `DESIGN_SYSTEM.md`.
- Responsive App-Shell: mobil Header + Bottom-Tab-Bar (5 Tabs je Rolle, Safe Areas, kein Hamburger), Desktop-Sidebar; Abmelde-Dialog.
- next-intl de/en mit `/{locale}`-Routing (`src/proxy.ts`), Sprachumschalter, lokalisierte 404- und Fehlerseite.
- Seiten: Startseite (`/`), Rollenauswahl (`/start`), interne Designsystem-Seite und Rollen-Vorschauen mit fiktiven Daten.
- Sicherheits-Header (nosniff, frame DENY, Referrer-Policy, Permissions-Policy), kein `X-Powered-By`.
- Tests: 63 Unit-Tests (Kontraste WCAG light/dark, Übersetzungsvollständigkeit, Navigation, Komponenten) und 68 E2E-Tests (Navigation, Sprache, 404, axe WCAG 2.2 AA auf 12 Seiten × light/dark × mobil/Desktop). Alle grün; Lint, Typecheck und Produktions-Build fehlerfrei.
- Screenshot-Vergleich mit den Tafeln 01, 03, 04, 10: Schrift, Farben, Abstände, Karten, Ring und Tab-Bar stimmen überein.

## Offen (Phasen 3–12)
Alle fachlichen Funktionen. Nächste Phase: 3 – Supabase, Migrationen, Authentifizierung, Rollen, RLS.

## Abweichungen zur Erwartung
- Statt der 21-seitigen PDF wurde eine Word-Datei mit 11 Tafeln geliefert, die nur die Schüler:innen-Sicht zeigt. Für Lehrkräfte, Eltern, Admin, Community, Ablefy, Support, Abmelde-Dialog gibt es keine Vorlage.

## Getroffene Entscheidungen (freigegeben 2026-12-13)
1. **Schülerzugang:** Klassencode + Alias/Benutzername/PIN wie Tafel 01, Konto bleibt `pending`, bis die Lehrkraft den Beitritt bestätigt. Persönliche Einmalcodes durch die Lehrkraft zusätzlich.
2. **Teilen mit Lehrkraft:** nur Voreinstellungen „Jedes Mal entscheiden“ und „Immer privat“; geteilt wird immer nur einzeln pro Eintrag (protokolliert, widerrufbar). Keine automatische Freigabe.
3. **Prozentring „Deine Resonanz“ / „Wochenbalance“:** berechnet ausschließlich aus Lernaktivität (erledigte Einheiten/Übungen gegenüber Wochenziel), nie aus Stimmungswerten; Beschriftung entsprechend.
4. **Schüler-Navigation:** wie Vorlage – Heute · Programme · Wissen · Fortschritt · Profil. Community, Nachrichten, Projekte über „Heute“ und Profil.

## Noch offen
- Modulanzahl School of Joy: Vorlage zeigt 12, Prompt nennt 13. Umsetzung CMS-gesteuert; Seed mit 13 Platzhaltermodulen, bis bestätigt.

## Fehlende Materialien / Zugangsdaten
- Originallogo (SVG) – Platzhalter in Verwendung.
- Vollständige 21-seitige PDF bzw. Designs für Nicht-Schüler-Rollen (falls vorhanden).
- Offizielle Modultitel 5–13 und alle Lerninhalte, Medien, Workbooks.
- Supabase-Projekt (URL, anon key, service role key) oder Freigabe für lokale Entwicklung ohne gehostetes Projekt.
- Ablefy-Zugang + offizielle API-/Webhook-Dokumentation.
- E-Mail-Versand (SMTP/Provider), optional KI-Provider.
- Rechtstexte: Impressum, Datenschutzerklärung, AV-Verträge.
- GitHub-Repository als dauerhafter Speicherort (Container ist vergänglich).

## Bekannte Einschränkungen
- Links auf der Startseite und Rollenauswahl (`/join`, `/login`, `/demo`) führen bis Phase 3 auf die 404-Seite.
- Bewusste Abweichungen von der Vorlage aus Barrierefreiheitsgründen (Navy statt Weiß auf Gold, dunklere Formularrahmen): siehe `DESIGN_SYSTEM.md` §2.
- Sprachumschalter reagiert erst nach dem Laden des JavaScripts (Hydration).
- Mockup-Darstellungen mit KI-Artefakten wurden nicht übernommen (z. B. Logo).

## Sicherheitsprüfungen
– (ab Phase 3)

## Technische Entscheidungen
- Roboto statt Roboto Condensed/Inter (Messvergleich `docs/design/font-comparison-roboto.png`).
- Schriften lokal (fontsource), keine Google-Fonts-Anfragen.
- Eigener Theme-Provider statt next-themes (React-19-Skriptwarnung).
- `text-body` = Farbe, `text-base` = Größe (Namenskonflikt behoben und per Test abgesichert).
- Markengrün #368A53 nur für Flächen; Text in #2C7344 (AA).

## Nächste Schritte
Phase 3: Supabase-Projekt oder lokale Entwicklung klären, Datenbankmigrationen mit RLS, Auth (E-Mail, Schüler-Klassencode + PIN mit Lehrkraft-Bestätigung), Rollen/Berechtigungen, Demo-Mandant.
