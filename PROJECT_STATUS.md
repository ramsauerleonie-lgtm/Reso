# PROJECT_STATUS – RESO | Resonanz Valley

**Aktuelle Phase:** 3 – Technische Grundlage (abgeschlossen, ohne laufendes Supabase-Projekt) · nächste: 4 – Programme & Inhalte (CMS) · Stand 2026‑12‑13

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

### Phase 3 – Technische Grundlage
- **Datenbank** (`DATABASE.md`): 3 Migrationen, 16 Tabellen in `public` + 4 interne, alle mit RLS. Rollen/Berechtigungen, Profile, Einstellungen, Ziele, Einwilligungen, Audit-Log, Rate-Limits, Schulen, Klassen, Mitgliedschaften, Eltern-Verknüpfungen, gehashte Zugangscodes. Fiktiver Demo-Seed.
- **Lokaler Datenbanktest ohne Docker/Supabase:** temporärer PostgreSQL-16-Cluster mit Supabase-Nachbildung (`npm run db:test`), 93 pgTAP-Prüfungen; TypeScript-Typen aus dem Schema (`npm run db:types`).
- **Next.js-Anbindung:** Supabase-Clients (RLS / Service-Rolle server-only / Browser), Sitzungsauffrischung im Proxy, Data Access Layer (`getCurrentUser`, `requireRole`), Konfigurationsprüfung mit Modus „nicht verbunden“.
- **Abläufe:**
  - Erwachsene: Registrierung (Eltern / Privat / Lehrkraft), E-Mail-Bestätigung (Callback), Anmeldung, Passwort vergessen/zurücksetzen, Rolle per Einladungscode freischalten.
  - Schüler:innen: Klassencode → Bestätigung → Profil (Alias, Benutzername, PIN) → Beitrittsanfrage; Anmeldung mit Benutzername + PIN; neue PIN per Einmalcode.
  - Onboarding in 4 Schritten (Tafel 02): Datenschutz-Hinweise bestätigen, Teilen-Modus, Ziele (max. 4), Bereit.
  - Lehrkräfte: Klassen anlegen, Klassencode erzeugen (einmalige Anzeige) / deaktivieren, Beitritte bestätigen/ablehnen, Einmal- und Eltern-Codes.
  - Eltern: Kind per Code verbinden. Admin: Schulen anlegen, Einladungscodes für Rollen.
  - App-Shell mit echter Sitzung, rollenabhängiger Navigation und Abmelden; Bereiche späterer Phasen mit ehrlichem Platzhalter.
- **Sicherheit** (`SECURITY.md`): Zod + Serverprüfung + RLS bei jeder Mutation, Rate-Limits, Codes nur als HMAC, Schüler-Passwort aus PIN + Pepper abgeleitet, Demo-Trennung per Trigger, keine Selbstvergabe von Rollen.
- **Tests:** 101 Unit-Tests, 93 pgTAP-Prüfungen, 125 E2E-Tests (inkl. axe auf 21 Seiten × hell/dunkel × mobil/Desktop und einem zweiten Server im Modus „verbunden“ mit Testkonfiguration). Lint, Typecheck, Produktions-Build (mit und ohne Supabase-Konfiguration) fehlerfrei.

## Offen (Phasen 4–12)
Programme/CMS, Check-ins und Reflexionen, Wissen, Fortschritt, Community, Nachrichten, Lizenzen/Ablefy, Demo-Zugang, PWA/Offline, Benachrichtigungen, Datenexport/Löschung. Nächste Phase: 4 – Programme, Module, Inhalte (CMS).

## Abweichungen zur Erwartung
- Statt der 21-seitigen PDF wurde eine Word-Datei mit 11 Tafeln geliefert, die nur die Schüler:innen-Sicht zeigt. Für Lehrkräfte, Eltern, Admin, Community, Ablefy, Support, Abmelde-Dialog gibt es keine Vorlage.

## Getroffene Entscheidungen (freigegeben 2026-12-13)
1. **Schülerzugang:** Klassencode + Alias/Benutzername/PIN wie Tafel 01, Konto bleibt `pending`, bis die Lehrkraft den Beitritt bestätigt. Persönliche Einmalcodes durch die Lehrkraft zusätzlich.
2. **Teilen mit Lehrkraft:** nur Voreinstellungen „Jedes Mal entscheiden“ und „Immer privat“; geteilt wird immer nur einzeln pro Eintrag (protokolliert, widerrufbar). Keine automatische Freigabe.
3. **Prozentring „Deine Resonanz“ / „Wochenbalance“:** berechnet ausschließlich aus Lernaktivität (erledigte Einheiten/Übungen gegenüber Wochenziel), nie aus Stimmungswerten; Beschriftung entsprechend.
4. **Schüler-Navigation:** wie Vorlage – Heute · Programme · Wissen · Fortschritt · Profil. Community, Nachrichten, Projekte über „Heute“ und Profil.

## In Phase 3 getroffen – freigegeben 2026-12-13
1. **Eltern-Verknüpfung (Jugendschutz):** Den Eltern-Code erzeugt nur die Lehrkraft einer *bestätigten* Klasse; Einlösen verbindet sofort (einmalig, max. 30 Tage gültig, protokolliert). Eltern sehen Stammdaten des Kindes, später Lernfortschritt – nie Check-ins/Reflexionen. Alternative: zusätzliche Bestätigung durch das Kind oder die Lehrkraft.
2. **PIN genau 6 Ziffern** statt „4–6“ laut Vorlage; triviale PINs werden abgelehnt.
3. **„Auf diesem Gerät angemeldet bleiben“ (Tafel 01) entfällt vorerst:** Die Sitzung bleibt bis zum Abmelden bestehen. Für geteilte Schulgeräte könnte später eine kurze Sitzungsdauer ergänzt werden.
4. **Teilen-Optionen im Onboarding:** nur „Jedes Mal entscheiden“ und „Immer privat“; die Vorlagen-Option „Mit meinem Trainer teilen“ entfällt (gemäß freigegebener Entscheidung „nur einzeln teilen“).
5. **Lehrkräfte** registrieren sich selbst, erhalten die Rolle aber nur per Einladungscode (Schul-Admin/Super-Admin). Freischaltung über Ablefy-Lizenzen folgt in Phase 10.
6. **Codeformat:** Klassencode 8 Zeichen `XXXX-XXXX` (zufällig) statt des lesbaren Musters `JOY-7B-2026` aus der Vorlage, weil lesbare Codes erratbar wären.
7. **Klassencode-Bestätigung** zeigt Schule und Klasse (keine Platz- oder Programmangaben, keine Personendaten).
8. **Fehlerfarbe** von #C94C4C auf #B83E3E abgedunkelt (Kontrast auf hellrotem Hintergrund 4,8:1).

## Noch offen
- Modulanzahl School of Joy: Vorlage zeigt 12, Prompt nennt 13. Umsetzung CMS-gesteuert; Seed mit 13 Platzhaltermodulen, bis bestätigt.

## Fehlende Materialien / Zugangsdaten
- Originallogo (SVG) – Platzhalter in Verwendung.
- Vollständige 21-seitige PDF bzw. Designs für Nicht-Schüler-Rollen (falls vorhanden).
- Offizielle Modultitel 5–13 und alle Lerninhalte, Medien, Workbooks.
- Supabase-Projekt (URL, anon key, service role key) und SMTP-Versand für Bestätigungs-E-Mails. Ohne Projekt sind die Auth-Abläufe nur bis zur Netzwerkgrenze getestet.
- Ablefy-Zugang + offizielle API-/Webhook-Dokumentation.
- E-Mail-Versand (SMTP/Provider), optional KI-Provider.
- Rechtstexte: Impressum, Datenschutzerklärung, AV-Verträge.
- GitHub-Repository als dauerhafter Speicherort (Container ist vergänglich).

## Bekannte Einschränkungen
- **Nicht gegen ein echtes Supabase-Projekt getestet:** Datenbanklogik gegen PostgreSQL 16 + Nachbildung; Supabase Auth (Registrierung, E-Mail-Links, Schüler-Anmeldung) nicht Ende-zu-Ende (kein Docker, GitHub-Releases in dieser Umgebung gesperrt).
- Demo-Zugang (`/demo`) noch nicht freigeschaltet; die Seite erklärt das.
- Programme, Wissen, Fortschritt, Benachrichtigungen, Einstellungen, Hilfe, Schüler-/Produktübersicht für Lehrkräfte, Eltern-Fortschritt, Admin-Inhalte/Lizenzen: Platzhalter („Dieser Bereich wird gerade aufgebaut“).
- Rechtstexte (Nutzungsbedingungen, Datenschutzerklärung) sind als [PLATZHALTER] gekennzeichnet; die Einwilligung speichert Version `entwurf-1`.
- Bewusste Abweichungen von der Vorlage aus Barrierefreiheitsgründen (Navy statt Weiß auf Gold, dunklere Formularrahmen): siehe `DESIGN_SYSTEM.md` §2.
- Sprachumschalter reagiert erst nach dem Laden des JavaScripts (Hydration).
- Mockup-Darstellungen mit KI-Artefakten wurden nicht übernommen (z. B. Logo).

## Sicherheitsprüfungen
- Phase 3: automatisierte Prüfungen siehe `SECURITY.md` §Tests (RLS-Abdeckung, anon-Rechte, `search_path`, Rollen-Selbstvergabe, Mandanten- und Demo-Trennung, Code-Hashing/Ablauf/Rate-Limits, Token-Fälschung, Open Redirect). Kein externer Penetrationstest.

## Technische Entscheidungen
- Roboto statt Roboto Condensed/Inter (Messvergleich `docs/design/font-comparison-roboto.png`).
- Schriften lokal (fontsource), keine Google-Fonts-Anfragen.
- Eigener Theme-Provider statt next-themes (React-19-Skriptwarnung).
- `text-body` = Farbe, `text-base` = Größe (Namenskonflikt behoben und per Test abgesichert).
- Markengrün #368A53 nur für Flächen; Text in #2C7344 (AA).

- Lokaler Datenbanktest mit PostgreSQL 16 + Supabase-Nachbildung + pgTAP statt Docker (`scripts/db/`).
- RLS-Hilfsfunktionen im Schema `private` (nicht exponiert), Codes zentral in `private.access_codes`.
- Zweiter Playwright-Server mit unerreichbarer Supabase-Adresse testet Formularverdrahtung und sicheres Scheitern.
- Optimistische Weiterleitung geschützter Bereiche im Proxy (verbindliche Prüfung im Server + RLS).

## Nächste Schritte
1. Freigaben zu „In Phase 3 getroffen“ (v. a. Eltern-Verknüpfung).
2. Supabase-Projekt anlegen (EU-Region), Migrationen einspielen, `.env.local` setzen, ersten Super-Admin vergeben, Abläufe einmal Ende-zu-Ende prüfen.
3. Phase 4: Programme, Module, Lerneinheiten, Medien (private Buckets), CMS für Admins, Zuweisung an Klassen.
