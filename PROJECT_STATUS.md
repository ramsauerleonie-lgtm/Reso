# PROJECT_STATUS – RESO | Resonanz Valley

**Aktuelle Phase:** 12 – Deployment-Vorbereitung (abgeschlossen; **kein Deployment erfolgt**) · Alle Phasen 1–12 umgesetzt · nächster Schritt: Inbetriebnahme nach Freigabe (`DEPLOYMENT.md`) · Stand 2026‑12‑14

**Einsatz:** nur unternehmensintern, keine öffentliche Veröffentlichung (Angabe der Auftraggeberin, 2026‑12‑14). Die Sicherheits- und Datenschutzregeln gelten unverändert.

Phasen laut Master-Prompt: 1 Analyse · 2 Designsystem · 3 Technische Grundlage · 4 Schulverwaltung · 5 Programme · 6 Persönliche Entwicklung · 7 Community · **7a Projekte** · 8 Eltern/Private · 9 Administration (CMS, Medien, Übungs-Builder) · 10 Integrationen (Ablefy, E-Mail, Benachrichtigungen, KI) · 11 QA · 12 Deployment-Vorbereitung. (In früheren Fassungen dieser Datei stand fälschlich „4 – Programme & Inhalte“.)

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

### Phase 4 – Schulverwaltung
- **Datenbank** (Migration `20261213000400_school_management.sql`, `DATABASE.md`): Schul-Stammdaten (Ort, Schulart, Kontakt), Klassen mit Start-/Enddatum, Archivieren/Wiederherstellen, Übertrag ins neue Schuljahr, Löschen mit Namensbestätigung; von Lehrkräften angelegte Schülerkonten, Zugang sperren/entsperren, Klassenwechsel, Sammel-Einmalcodes, Importprotokoll; Produkte, Lizenzen (Person oder Schule), Freischaltung je Klasse, Platzgrenzen, Laufzeit/Verlängerung, Aktivierungscodes, Ablauf-Erinnerungen (Erfassung). Alle Schreibwege über geprüfte Funktionen, alle Tabellen mit RLS.
- **Lehrkräfte:**
  - Dashboard (`/teach`): Begrüßung, Datum, Kennzahlen, Schnellzugriffe, Klassenliste.
  - Klassen (`/teach/classes`): Suche, aktiv/archiviert, Anzahl Schüler:innen und Programme; Anlegen (Name, Schule, Schuljahr, Start, optional Ende) mit Bestätigung: Klassencode, QR-Code (`/join?code=…`), Kopieren, „Schüler:innen hinzufügen“, „Zur Klasse“.
  - Klassendetail mit Tabs Übersicht · Schüler:innen · Zugänge · Programme · Einstellungen (Stammdaten, Archivieren, Übertragen, Löschen).
  - Schüler:innen (`/teach/students`): einzeln anlegen, Liste mit Suche/Filter (Name, Klasse, Zugangsstatus), Mehrfachauswahl → Einmalcodes, Verwalten (Code neu ausstellen, sperren, verschieben, entfernen). **Keine** Check-ins, Reflexionen oder Stimmungen.
  - Import (`/teach/classes/[id]/import`): CSV/XLSX, Vorlage, Spaltenzuordnung, Vorschau mit Prüfung und Dubletten (Datei und Klasse), Bestätigung, Ergebnis mit Codes, Protokoll (ohne Namen).
  - Codes: Liste mit Kopieren und CSV-Export (nur im Browser erzeugt, Schutz gegen Formel-Injektion, Hinweis zur sicheren Aufbewahrung).
  - Programme (`/teach/products`): Produkte je Klasse ein-/ausschalten – nur mit gültiger Lizenz und freien Plätzen.
- **Lizenzen:** `/licenses` (eigene Lizenzen, Aktivierungscode einlösen); `/admin/licenses` (Kennzahlen, Filter, anlegen, Aktivierungscodes erzeugen) und `/admin/licenses/[id]` (Status, Enddatum, Plätze, Notiz, Verlängern, zugeordnete Klassen). Abgelaufene Lizenzen sperren nur Inhalte, Konten bleiben bestehen.
- **Admin-Schulen:** `/admin/schools` und `/admin/schools/[id]` (Stammdaten, Status, Klassen, Lizenzen).
- **Tests:** 114 Unit-Tests (u. a. Import-Parser, Dubletten, CSV-Escaping), 174 pgTAP-Prüfungen (79 neu: Mandanten, Rechte, Platzgrenzen, Ablauf, Verlängerung, Codes, Erinnerungen, Demo-Trennung), 127 E2E-Tests (neu: Weiterleitung der neuen Bereiche, QR-Code-Vorbelegung). Lint, Typecheck, Prettier und Produktions-Build fehlerfrei.

### Phase 5 – Programme
- **Datenbank** (Migration `20261213000500_programs.sql`, `DATABASE.md`): Programme (je Produkt, Szene, Zielgruppe, Sprache, Freischaltmodus, Status), Module, Inhalte (Text, Video, Audio, Workbook, PDF, Übung, Gruppenaufgabe, Abschluss; Zielgruppe Lernende/Lehrkräfte/Eltern), Medien im privaten Bucket `program-media`, Übungen mit Definition je Sprache, private Übungsantworten, Fortschritt, Lernereignisse, Notizen, Merkliste, Modulfreischaltungen. Zugriff ausschließlich über `has_product_access` + Freischaltregel in der Datenbank.
- **Freischaltung:** Standard monatlich (Modul n ab Startdatum + n−1 Monate), alternativ „alle sofort“ oder „manuell“, Ausnahmen je Klasse oder Person (`admin_set_module_unlock`). Zustände Gesperrt · Verfügbar · Begonnen · Abgeschlossen. Einmal begonnene Module bleiben bei gültiger Lizenz erreichbar.
- **Oberfläche:**
  - `/programs` (Meine: zugewiesen, eigene Lizenz, weitere) und `/programs/discover` (Filter nach Zielgruppe); Programmdetail mit Szene, Fortschritt, Start/Weiter; Modulliste mit Sperrdatum.
  - Modulseite: Inhalte mit Status, nächster Schritt, Lernziele, Reflexionsfragen, persönliche Notizen, Lehrkraft-Materialien (nur Vorschau für Lehrkräfte).
  - Videoplayer (Play/Pause, Spulen, Lautstärke, Untertitel, Geschwindigkeit, Vollbild, Fortsetzen, Abschließen), Audioplayer (Bergszene, goldener Fortschritt, ±15 s, Geschwindigkeit, Hintergrundwiedergabe über Media Session, Bildschirm-dimmen-Modus), Workbook (Seiten, Autosave, Handschrift-Schrift, PDF im Browser + Download), Übungen (Einfach-/Mehrfachauswahl, Freitext, Skala, Checkliste, Zuordnen, Reflexion) mit Autosave.
  - `/progress` (Tage in Resonanz, Woche Mo–So, Kacheln, Wochenbalance, Verlauf 7 Tage mit Tabellenansicht, meine Programme), `/today` (Lernring, aktuelles Modul „Weiterlernen“), `/saved` (Merkliste).
  - Lehrkräfte: Programmvorschau aller Module inkl. Lehrkraft-Materialien; Schülerliste zeigt abgeschlossene Module und letzte Lernaktivität (Datum).
- **Medien:** Auslieferung nur über `/api/media/[id]` – Rechteprüfung in der Datenbank, danach kurz gültige signierte URL (Video/Audio 3 h, PDF 10 min), `Cache-Control: private, no-store`. Pfade erreichen den Browser nie.
- **Demo-Inhalte:** Module 1–3 von „School of Joy – Deutsch“ im Seed mit `[DEMO]`-Einheiten; Demo-Video/-Audio technisch erzeugt (Sinuston, Farbfläche) unter `public/demo-media/` – nur für Designsystem-Seite und Tests, kein offizieller Inhalt.
- **Tests:** 125 Unit-Tests (neu: Übungsdefinitionen/Antwortprüfung, Medien-Hilfen, Übungsfelder, Player), 238 pgTAP-Prüfungen (64 neu: Sichtbarkeit, Entwürfe, monatliche/manuelle Freischaltung, Lizenzstatus, gesperrte Konten, Lehrkraft-Vorschau, Fortschritt, Statistik, **Privatheit der Übungsantworten gegenüber Lehrkraft und Super-Admin**, Klassenübersicht, Notizen, Merkliste), 129 E2E-Tests (neu: Weiterleitung der Lernbereiche, Medien-Route ohne Sitzung 401/no-store, axe auf den Playern). Lint, Typecheck, Prettier, Produktions-Build fehlerfrei.

### Phase 6 – Persönliche Entwicklung
- **Datenbank** (Migration `20261213000600_personal_growth.sql`): Check-ins (4 freiwillige Skalen 1–5, Notiz, „Was hat dir gutgetan?“, Themen), Reflexionsbuch (Reflexion, Erfolgsmoment, Veränderung), persönliche Ziele mit Schritten, Stärken/Interessen, Einzelfreigaben mit Zugriffsprotokoll, Abzeichen-Definitionen, Ziel-Ereignisse. Alles nur für die Eigentümer:in lesbar (keine Policy für Lehrkräfte, Eltern, Support, Admins); Tagesgrenzen gegen Missbrauch.
- **Verschlüsselung:** Freitexte von Check-ins und Reflexionsbuch werden im Server mit AES-256-GCM verschlüsselt (`PRIVATE_CONTENT_KEYS`, Schlüsselring mit Rotation, an Person und Feld gebunden). Die Datenbank lehnt Klartext in diesen Spalten ab.
- **Oberfläche (Schüler:innen/Private):**
  - `/checkin`: zweistufig wie Master-Prompt §19 plus Sichtbarkeitsschritt (Tafel 03), nur bei „Jedes Mal entscheiden“ und vorhandener Lehrkraft; Standard „Nur ich“.
  - `/progress/entries/[id]` (Werte, Reflexion, Sichtbarkeit, Abrufe, Bearbeiten, Freigabe ändern/zurücknehmen, Löschen), `/progress/calendar` (Monatskalender Check-in/Übung/Lernen, Tagesliste), `/progress/checkins` (Woche/Monat, Diagramme je Dimension mit Tabellenansicht, Themen, eigene Reflexionen).
  - `/growth` „Meine Entwicklung“: Stärken & Interessen, Ziele (Schritte, pausieren, erreicht), Reflexionsbuch mit Erfolgsmomenten/Veränderungen und Suche (nur im Browser), Abzeichen & Meilensteine, gespeicherte Inhalte.
  - „Heute“: Check-in-Karte; „Fortschritt“: Kachel Check-ins, Resonanzpunkte, Links; Profil: „Meine Entwicklung“, „Datenschutz & Freigaben“ (Voreinstellung, Zählung, Freigaben, Zugriffsverlauf).
- **Lehrkräfte:** `/teach/shared` „Mit mir geteilt“ – Inhalte erst nach Klick auf „Öffnen“ (kein Abruf durch Link-Vorabladen); jeder Abruf wird protokolliert und der Schüler:in angezeigt. Zugriff endet bei Widerruf, Klassenaustritt oder Archivierung.
- **Resonanzpunkte/Abzeichen:** nur aus Lernaktivität und erreichten Zielen, berechnet aus unveränderlichen Ereignissen (keine Abzüge, auch nicht beim Löschen/Zurücksetzen); nie für Check-ins/Reflexionen; keine Ranglisten.
- **Hilfe-Hinweis:** allgemein bei Check-in und Reflexionsbuch, Hilfsangebote als `[PLATZHALTER]`. Keine automatische Auswertung von Texten.
- **Tests:** 141 Unit-Tests (neu: Verschlüsselung inkl. Manipulation/Rotation/Bindung, Validierung, Tagesmittel, Check-in-Ablauf mit Standard „Nur ich“), 295 pgTAP-Prüfungen (57 neu: Eigentümer-Sichtbarkeit gegenüber Mitschüler:in, Lehrkraft, Eltern, Support, Super-Admin, anon; Klartext-Sperre; Teilen nur mit eigener Klassenlehrkraft; Protokoll; Widerruf; Klassenaustritt; „Immer privat“; Grenzen; Punkte ohne Abzüge), 130 E2E-Tests (neu: Weiterleitung aller neuen Bereiche; axe auf Check-in/Werten/Abzeichen im Designsystem). Lint, Typecheck, Prettier, Produktions-Build fehlerfrei.

### Phase 7 – Community & Nachrichten (nur Text)
- **Datenbank** (Migration `20261213000700_community.sql`): Gruppen (Klasse, Schule, schulübergreifend Schüler:innen, Lehrkräfte, Eltern, Programm, eigene), Mitgliedschaften, Beiträge mit Kategorien, Kommentare, Reaktionen (Herz, Danke, Stark, Idee), Umfragen, Merken, „Für mich ausblenden“, Community-Regeln mit Zustimmung (Version), Meldungen, Moderationsprotokoll, Einschränkungen, Blockieren, Unterhaltungen (Klasse, 1:1, Gruppe), Nachrichten, Hinweise. Alles mit RLS; Schreiben ausschließlich über geprüfte Funktionen mit Rate-Limits.
- **Räume:** Klassen- und Schulraum entstehen automatisch; schulübergreifender Schüler:innenraum ist immer vorab moderiert; Lehrkräfte- und Elternräume nur für Erwachsene. Demo-Räume strikt getrennt.
- **Anonym:** andere sehen „Anonym“; Aufdecken nur durch globale Moderation, nur bei einer Meldung, nur mit Begründung, protokolliert, die Person wird informiert. Blockieren blendet anonyme Beiträge nicht aus (sonst wäre die Person erkennbar) – dafür „Für mich ausblenden“.
- **Nachrichten:** Klassenchat (Klassenlehrkräfte + Schüler:innen), 1:1 unter Schüler:innen nur in derselben Klasse, 1:1 unter Erwachsenen (gleiche Schule; Eltern ↔ Lehrkraft des eigenen Kindes), keine privaten 1:1 Erwachsene–Kind. Je Schule abschaltbar (Community, Nachrichten, Schüler-1:1). Echtzeit über Supabase Realtime (nur sichtbare Nachrichten, RLS) mit Abfrage alle 20 s als Rückfall. Nutzer:innen können Nachrichten nicht löschen (Beweissicherung bei Meldungen); Moderation kann ausblenden.
- **Oberfläche:** `/community` (Räume), `/community/[groupId]` (Feed mit Kategorien, Seitenweise), Beitrag/Kommentare/Bearbeiten, `/community/new` (eigene Gruppe, Lehrkräfte), Gruppeneinstellungen, `/community/rules`, `/community/saved`, `/messages` (+ neu, Unterhaltung), `/moderation` (Warteschlange, Meldungen, Aufdecken, Einschränkungen), `/notifications` (Hinweise statt Platzhalter), blockierte Personen unter Datenschutz, Schaltflächen je Schule in der Schulverwaltung. Navigation: Community/Nachrichten in der Sidebar und über Header-Symbol (mobil), Ungelesen-Zähler.
- **Tests:** 153 Unit-Tests (12 neu: Schemas, Beitragskarte inkl. Anonym/Klartext/Meldung, Composer), 389 pgTAP-Prüfungen (94 neu: Raumzugriff je Rolle/Schule/Demo, Regeln, Anonymität, Vorabmoderation, Moderationsgrenzen, Meldungen, Aufdecken, Nachrichtenregeln, Blockieren, Einschränkungen, Schulschalter), 130 E2E-Tests (Weiterleitung der neuen Bereiche ergänzt). Lint, Typecheck, Prettier, Produktions-Build fehlerfrei.

### Phase 7a – Projektbereich
- **Datenbank** (Migration `20261213000800_projects.sql`): Projekte (Klasse oder Schule, Thema, Ziele, Zeitraum, Status), Partnerschulen mit Zustimmung beider Schulen, Projektgruppen, Mitglieder (Leitung/Mitglied), Meilensteine, Aufgaben, Material (Text/https-Links), Austausch (Kommentare, Updates), Ergebnisse/Präsentationen (Textabschnitte), Projektideen, Punkte-Ereignisse. Alle Tabellen mit RLS ohne direkte Rechte; Zugriff nur über geprüfte Funktionen mit Grenzen und Audit.
- **Oberfläche:** `/projects` (aktuelle/abgeschlossene Projekte, freigegebene Ergebnisse aus Klasse/Schule), `/projects/new` (Lehrkräfte, auch aus der Klassenansicht), `/projects/[id]` mit Reitern Überblick · Aufgaben (+ Meilensteine) · Team (Mitglieder, Projektgruppen) · Material · Austausch · Ergebnisse, `/projects/[id]/settings` (Angaben, Status, Partnerschulen, Löschen mit Titelbestätigung), `/projects/results/[id]` (Ergebnis bzw. Präsentationsmodus), `/projects/ideas` (Vorschläge der Schüler:innen, Entscheidung durch Klassenlehrkräfte), `/admin/projects` (Zustimmung der Schuladministration). Einstiege über Heute, Profil, Lehrkraft-Übersicht, Klassenansicht, Sidebar und Administration.
- **Punkte:** 10 je erledigter eigener Aufgabe, 20 einmalig je abgeschlossenem Projekt (`app_settings`), aus unveränderlichen Ereignissen; keine Abzüge, auch nicht beim Wiederöffnen oder Löschen.
- **Tests:** 166 Unit-Tests (13 neu: Link-/Abschnitts-/Datumsprüfung, Aufgabenrechte, Filter, Präsentationsmodus, Freigabe-Optionen), 474 pgTAP-Prüfungen (85 neu: Anlegen nur durch Lehrkräfte eigener Klassen, Kandidat:innen nur eigene Schule, kein direkter Tabellenzugriff, Aufgabenrechte, Punkte ohne Abzug, stufenweise Freigabe ohne Namen, Rücknahme bei Bearbeitung, Ideen, Partnerschaften mit beiden Zustimmungen, Vorabmoderation, Ende der Partnerschaft, Demo-Trennung, anon), 130 E2E-Tests (Weiterleitung der Projektbereiche ergänzt). Lint, Typecheck, Prettier, Produktions-Build fehlerfrei.

### Phase 8 – Eltern und private Teilnehmer:innen
- **Datenbank** (Migration `20261213000900_family.sql`): `family_impulses` (Impulse für den Familienalltag, nur Redaktion schreibt), Eltern-RPCs `my_children`, `child_progress`, `parent_materials`, `current_family_impulse`, Transparenz-RPC `my_parent_viewers` für Kinder, Redaktions-RPCs `save_family_impulse`/`delete_family_impulse`. `private.can_view_content` erweitert: Eltern lesen Inhalte mit `audience = 'parent'` nur, wenn das Modul für ein aktiv verknüpftes Kind (gleicher Demo-Status, aktive Konten) verfügbar ist – damit funktionieren auch Medien über `/api/media`.
- **Oberfläche Eltern:** `/family` (Begrüßung, Kindauswahl, Klasse/Schule, Lerneinheiten diese Woche mit 4-Wochen-Diagramm, aktive Programme, Impuls mit [PLATZHALTER]), `/family/progress` (Programme, Lerneinheiten pro Woche mit Zeitraum 4/8/12/26 Wochen, Diagramm + Tabellenansicht, abgeschlossene Module mit Datum, Hinweis „Was du hier siehst“), `/family/programs` (aktive/abgeschlossene Programme, Beschreibung, Eltern-Materialien je Modul), `/family/materials/[id]` (Text, Video, Audio, PDF ohne Fortschritt), `/family/children` (Klasse, Programme, Status, verbunden seit, Verbindung lösen mit Bestätigung, Eltern-Code).
- **Transparenz für Kinder:** `/profile/privacy` zeigt Schüler:innen die verbundenen Elternkonten und eine Liste „Das sehen sie / Das sehen sie nie“.
- **Private Teilnehmer:innen:** Lizenzkarte auf „Heute“ (aktive Lizenzen, Gültigkeit, „Lizenzen & Aktivierung“); Community, Nachrichten und Projekte sind für sie ausgeblendet und per Bereichsschutz gesperrt (`COMMUNITY_ROLES`, `PROJECT_ROLES`).
- **Tests:** 173 Unit-Tests (7 neu: Kindauswahl, Zeiträume, Navigation privater Teilnehmer:innen, Diagramm-Tabelle, Bestätigung beim Lösen), 530 pgTAP-Prüfungen (56 neu: nur eigenes Kind, widerrufene Verknüpfung, Demo-Trennung auch bei Altbestand, Lehrkraft/Kind ohne Elternansicht, keine Antworten/Rohdaten/Uhrzeiten, Zeitraum, Materialien nur freigeschalteter Module, Medienzugriff, Impulse nur veröffentlicht, Redaktionsrechte, Lösen), 130 E2E-Tests (Weiterleitung der Elternbereiche ergänzt). Lint, Typecheck, Prettier, Produktions-Build fehlerfrei.

### Phase 9 – Administration (CMS, Medien, Support, Benutzer, Einstellungen)
- **Datenbank** (Migration `20261213001000_admin.sql`): Recht `support.manage`; Archiv-Status für Module/Inhalte; `content_versions` (Stand vor jeder Änderung, höchstens 50 je Element); CMS-RPCs `cms_save_program/module/content/exercise`, `cms_duplicate_module`, `cms_reorder`, `cms_set_status` (Veröffentlichen nur mit `content.publish`), `cms_delete` (nur Entwürfe ohne Lernspuren), `cms_restore_version`; Medien (`cms_create_media` → Pfad + Status „pending“, `cms_media_ready`, `cms_update_media`, `cms_media_usage`, `cms_delete_media` nur ungenutzt, `content_image`, `program_cover`); Support (`support_tickets`, `support_messages` mit internen Notizen, `support_attachments`; RPCs für Anfragende und Support; Löschfrist Anhänge); Benutzerverwaltung (`admin_search_users`, `admin_user_detail`, `admin_set_account_access`), `admin_stats`, `admin_settings`/`admin_set_setting` (nur freigegebene Schlüssel).
- **CMS-Oberfläche** (`/admin/content`): Programme sortierbar (Ziehen + Tastatur), Programm-/Modul-/Inhaltsformulare je Sprache (de/en), Status (Entwurf/Veröffentlicht/Archiv), Duplizieren von Modulen, Fassungen mit Wiederherstellen, Vorschau in der Lernansicht, Texteditor mit einfacher Formatierung und Vorschau (Überschriften, Listen, fett/kursiv, https-Links, Bilder aus der Medienbibliothek), Übungs-Builder für alle 7 Übungsarten (geprüft mit denselben Zod-Schemas wie die Lernansicht), Medienbibliothek (`/admin/content/media`: Hochladen direkt in den privaten Speicher mit Fortschritt, Titel/Sprache, Löschen nur ungenutzter Dateien), Familien-Impulse (`/admin/content/impulses`).
- **Lernansicht:** Texte von Lerninhalten und Eltern-Materialien werden mit der sicheren Formatierung dargestellt (`RichText`, nie HTML); Bilder nur über `/api/files` mit Rechteprüfung.
- **Hilfe & Support:** `/help` (rollenabhängige Antworten zur Bedienung, Weg zum Support, Privatsphäre), `/help/support` (Anfrage + eigene Anfragen), `/help/support/[id]` (Verlauf, Antworten, Anhänge nur für Erwachsene, als erledigt markieren); `/admin/support` (Warteschlange nach Dringlichkeit, Filter), `/admin/support/[id]` (Status, Priorität, Zuständigkeit, interne Notizen, Stammdaten der anfragenden Person). Hilfe ist zusätzlich über das Profil erreichbar (mobil).
- **Benutzer & Einstellungen:** `/admin/users` (Suche nach Name/Benutzername, exakte E-Mail nur bei Erwachsenen, Rollenfilter, Einladungen), `/admin/users/[id]` (Stammdaten, Schulen/Klassen, Rollen vergeben/entziehen, Konto sperren/entsperren mit Begründung – keine privaten Inhalte, keine Anmeldung als andere Person), `/admin/settings` (Wochenziel, Punktewerte). Admin-Übersicht mit Kennzahlen (ohne Demo-Daten) und Bereichen je Recht.
- **Dateien:** `/api/files/[id]` liefert Bilder in Inhalten, Programmcover, Redaktionsvorschau und Support-Anhänge nach Rechteprüfung als kurz gültige signierte URL (`no-store`).
- **Tests:** 196 Unit-Tests (23 neu: Formatierung/XSS/nur https, Editor-Hilfen, Medienarten/-grenzen, Slugs, Übersetzungen, Übungs-Builder für alle Typen, Sortierliste per Tastatur, Anhänge, Hilfe je Rolle), 619 pgTAP-Prüfungen (89 neu: Redaktions- und Freigaberechte, Versionen, Reihenfolge, Löschen nur ohne Lernspuren, Medien-Grenzen/-Verwendung, Bildzugriff nur über sichtbaren Inhalt, Support-Zugriff ohne private Inhalte, interne Notizen, Anhänge nur Erwachsene, Benutzersuche, Sperren mit Begründung, Kennzahlen, Einstellungen), 132 E2E-Tests (Weiterleitung aller neuen Bereiche, `/api/files` ohne Sitzung). Lint, Typecheck, Prettier, Produktions-Build fehlerfrei.

### Phase 9a – Umfragen, Feedback, Kalender
- **Datenbank** (Migration `20261214000100_surveys_events.sql`): Rechte `surveys.manage`, `events.manage`, `feedback.read`; gemeinsame Zielgruppenprüfung `private.in_audience` (Bereich global/Schule/Klasse + Rollen + aktives Konto + Demo-Trennung; Eltern nur über ein aktives Kind in Schule/Klasse); alle neuen Tabellen ohne direkte Rechte, Zugriff nur über RPCs.
- **Umfragen** (`/surveys`): Builder mit Einfach-/Mehrfachauswahl, Skala, Freitext, Pflichtfragen, Zeitraum, Wiederholung (wöchentlich/monatlich); Zielgruppe nach Bereich; Schüler:innen nur anonym (auch per CHECK in der Datenbank). Anonyme Antworten ohne Person und ohne Datum; Teilnahme wird nur vermerkt, damit niemand doppelt antwortet. Auswertung (`/surveys/[id]/results`) mit Balkendiagrammen + Tabellenansicht; anonym erst ab 5 Antworten, Freitext ab 10 in zufälliger Reihenfolge; CSV anonym nur als Zusammenfassung, namentliche Umfragen (nur Erwachsene) auch alle Antworten (Export protokolliert).
- **Feedback:** Knopf auf Programm-, Modul-, Inhalts-/Übungsseiten und in der Hilfe (App); gespeichert werden nur Ziel, Art, Bewertung, Text, Rolle und Datum – keine Person. Postfach `/admin/feedback` (Recht `feedback.read`) nach Status/Bereich gefiltert und nach Programm gruppiert; keine Antwortfunktion.
- **Kalender** (`/events`): Monatsansicht als Liste je Tag, Veranstaltungsseite, Anlegen/Bearbeiten (Kategorie, Zeit, Ort, https-Meeting-Link, Anmeldung mit Plätzen/Frist), Veröffentlichen/Absagen/Löschen, Teilnehmendenliste nur für Verwaltende, Selbst-Anmeldung mit Erinnerung (1 Stunde/1 Tag vorher). Meeting-Links nur für Angemeldete (bzw. bei Terminen ohne Anmeldung für die Zielgruppe). Kalenderdatei `.ics` für einen Termin und für alle eigenen Anmeldungen (`/api/calendar/[id|mine]`, nur mit Sitzung, `no-store`).
- **Hinweise:** anstehende Erinnerungen und offene Umfragen auf „Heute“ und unter „Benachrichtigungen“ (nur in der App). Navigation: Kalender und Umfragen in der Desktop-Seitenleiste und im Profil (mobil).
- **Tests:** 215 Unit-Tests (19 neu: ICS-Maskierung/Zeilenfaltung/kein Teilnehmerbezug, https-Links, Zielgruppe je Bereich, Zeiten, Monatsbereiche, Umfrage-/Antwort-Schemas, Schüler:innen nur anonym, Mindestzahlen in der Darstellung, CSV-Zusammenfassung mit Formelschutz, Pflichtfragen, Feedback-Schema), 686 pgTAP-Prüfungen (67 neu: Lehrkräfte nur eigene Klassen, Zielgruppen, Entwurf unsichtbar, einmal je Runde, anonyme Antworten ohne Person/Datum, 5/10-Grenzen, kein Rohexport anonym, Fragen fest nach Antworten, Schuladministration, Support ohne Umfragen, Demo-Trennung, Feedback ohne Personenbezug, https-Links, Link erst nach Anmeldung, Plätze, Teilnehmende nur für Verwaltende), E2E (Weiterleitung aller neuen Bereiche, `/api/calendar` ohne Sitzung). Lint, Typecheck, Prettier, Produktions-Build fehlerfrei.

### Phase 10 – Integrationen (Benachrichtigungen, E-Mail, Push, Kauf-Schnittstelle, KI)
- **Datenbank** (Migration `20261214000200_integrations.sql`): Benachrichtigungen (`notifications`, nur Eigentümer:in über RPCs), Einstellungen je Bereich, Push-Abos, Versand-Warteschlange (`private.delivery_queue`), Kaufereignisse (`purchase_events`), KI-Hinweise (`moderation_ai_flags`); alle ohne direkte Tabellenrechte. Auslöser für Nachrichten, Projektaufgaben, Lizenz-/Programmfreischaltungen, veröffentlichte/abgesagte Veranstaltungen und Umfragen; Zeitpläne für Lizenzablauf, Termin-Erinnerungen und neue Module.
- **Benachrichtigungen** (`/notifications`): App-Hinweise und Community-Hinweise zusammen, gelesen/ungelesen, einzeln oder alle als gelesen markieren, Zähler am Glockensymbol. Sachliche Texte ohne Druck, in der Sprache der Person.
- **Einstellungen** (`/settings`, `/settings/notifications`): je Bereich In-App/E-Mail/Push; E-Mail und Push nur für bestätigte Erwachsenenkonten außerhalb der Demo und nur, wenn der Kanal auf dem Server eingerichtet ist. Push je Gerät erst nach Klick und Browser-Zustimmung; Inhalt nur „Neue Benachrichtigung in RESO“.
- **Versand:** SMTP (beliebiger Anbieter, `nodemailer`, nur Text-E-Mails) und Web-Push (`web-push`, VAPID) – ohne Konfiguration wird nichts gesendet. Zeitpläne über `/api/cron/dispatch|scheduled|cleanup` mit `Authorization: Bearer CRON_SECRET` (Vergleich in konstanter Zeit); `cleanup` löscht auch abgelaufene Support-Anhänge im Speicher.
- **Kauf-Schnittstelle (neutral):** Eingang `ingest_purchase_event` mit Doppelerkennung, Produktzuordnung, Anlage/Verlängerung/Widerruf von Lizenzen, Fehlerstatus und Protokoll; Zuordnung über die bestätigte E-Mail-Adresse, sonst „wartet auf Konto“ bis „Käufe übernehmen“. **Ablefy bleibt gesperrt** (`/api/webhooks/purchases/[provider]` → 501), bis offizielle Dokumentation und Zugang vorliegen; bis dahin Aktivierungscodes + Admin-Zuordnung. Testmodus (`PURCHASE_TEST_MODE=true`) erzeugt fiktive Käufe durch dieselbe Verarbeitung.
- **Admin:** `/admin/integrations` (Status der Kanäle ohne Geheimnisse, Produktzuordnung, Protokoll mit „Erneut versuchen“/„Ignorieren“, Testmodus), `/admin/notices` (Mitteilungen an Rollen, global bzw. eigene Schule), KI-Schalter unter `/admin/settings`.
- **Lizenzseite:** Karte „Verbindung“ mit Status, Freischaltweg, Code-Hinweis (nicht erneut anzeigbar), gültig bis, freigeschaltete Produkte, „Neuen Code eingeben“ und – sobald Käufe angebunden sind – „Käufe übernehmen“.
- **KI (vorbereitet, aus):** austauschbare Anbieter-Schnittstelle (`src/lib/ai`), Adapter für Anthropic Claude über das offizielle SDK. Assistent `/assistant` nur für freigeschaltete Erwachsenen-Rollen (nie Schüler:innen), feste Sicherheitsregeln, keine Speicherung, Rate-Limit. KI-Moderation nur für Beiträge/Kommentare Erwachsener, Ergebnis nur Kategorien in einer Prüfliste für die Moderation, keine automatischen Sanktionen. Ohne Anbieter funktioniert die App vollständig.
- **Tests:** 232 Unit-Tests (17 neu: Texte aller Hinweisarten in beiden Sprachen, Nachrichtenhinweis ohne Inhalt, nur interne Links, Text-E-Mail mit Abbestellhinweis, Zeitplan-Geheimnis, Testadressen, Kaufschema, Sicherheitsregeln im Systemprompt, Gesprächsgrenzen, keine Schüler:innen-Freischaltung, Einstellungen nur mit erlaubten Kanälen), 796 pgTAP-Prüfungen (110 neu: Eigentümer-Zugriff, Doppelhinweise, Kanäle nur für bestätigte Erwachsene außerhalb der Demo, Versand nur mit Service-Rolle, Abbestellen wirkt sofort, alle Auslöser inkl. Zielgruppe, Verwaltungsmitteilungen mit Bereich/Rollen/Demo-Trennung, Kaufeingang idempotent, unbekanntes Produkt, Testmodus nur fiktive Adressen, Übernahme nach Bestätigung, Verlängerung/Rückerstattung, maskiertes Protokoll, KI-Schalter ohne Schüler:innen, KI-Texte nur von Erwachsenen, Prüfliste nur für Moderation, keine automatische Sanktion), 138 E2E-Tests (neue Bereiche nur mit Sitzung, Zeitpläne ohne Geheimnis 401, Kauf-Webhooks 501, Service Worker ohne Cache). Lint, Typecheck, Prettier, Produktions-Build fehlerfrei.

### Phase 11 – QA
- **Lokaler QA-Stack** (`scripts/local-stack/`, `npm run test:stack`, Details `TESTING.md`): Da Docker-Images und Supabase-Binärdateien in dieser Umgebung nicht ladbar sind, bildet ein kleiner Node-Server Supabase Auth und PostgREST über einer lokalen PostgreSQL-16-Datenbank mit allen Migrationen nach; RLS greift wie in Supabase. Fiktive QA-Welt „QA-Schule Nord [TEST]“ mit allen Rollen und Admin-Untergruppen.
- **Rollen-Durchgang:** 13 Konten × (iPhone 14 + Desktop) = 26 Durchgänge, je bis zu 70 Seiten mit echter Anmeldung; geprüft auf Serverfehler, Fehlerseiten, Konsolenfehler, unübersetzte Texte und axe WCAG 2.2 AA. Ergebnis nach den Korrekturen: 26/26 ohne Befund.
- **Datenschutz-/Mandantenabläufe (4/4 grün):** privater Check-in bleibt für Lehrkraft, Eltern und Support unsichtbar · Lehrkraft einer Schule kann Klasse/Schule/Schülerin einer anderen Schule nicht öffnen · Klasse anlegen → Beitritt per Code → Bestätigung → Anmeldung · Eltern sehen nur das verknüpfte Kind.
- **Gefundene und behobene Fehler:**
  - Alle App-Seiten: „Date.now() während des Prerenderings“ (Sitzungsprüfung vor `connection()`) → `connection()` in `getCurrentUser` und `createSupabaseServerClient`.
  - 15 Seiten luden Daten außerhalb einer Suspense-Grenze (blockierte sofortige Navigation) → eigene Suspense mit Ladeskelett.
  - Barrierefreiheit: fokussierbare Diagrammelemente in `aria-hidden`-Hüllen (Fortschritt, Eltern-Wochenansicht, Check-in-Verlauf, Umfrageergebnisse) → `accessibilityLayer={false}`; zu geringer Kontrast der Nummer gesperrter Module → `text-body` (Kontrasttest ergänzt).
  - Avatar-Initialen aus Kennzeichnungen („[D“) → nur Buchstaben/Ziffern („AD“).
- **Designabgleich** (Tafeln 03, 04, 05, 08, 10 gegen Screenshots iPhone 14): Aufbau, Farben, Karten, Ringe, Tab-Bar stimmen. Angepasst: Begrüßung nach Tageszeit („Guten Morgen/Hallo/Guten Abend“, Europe/Vienna), aktive Segment-Reiter in Navy wie Tafel, „Meine Programme“ im Profil. Verbleibende bewusste Abweichungen siehe „Bekannte Einschränkungen“.
- **Tests:** 234 Unit-Tests (Übersetzungstest versteht jetzt ICU-Auswahltexte), 796 pgTAP-Prüfungen, 138 E2E-Tests, QA-Stack 26 Rollen-Durchgänge + 4 Abläufe (nach den letzten Änderungen erneut: Schüler:in Demo/QA, Lehrkraft QA, Eltern Demo, privat – mobil + Desktop, 10/10 ohne Befund). Lint, Typecheck, Prettier, Produktions-Build fehlerfrei. Übersicht aller Testebenen: `TESTING.md`.

### Phase 12 – Deployment-Vorbereitung
- **PWA:** Manifest (Name, Farben, Start `/home` → Bereich der Rolle), App-Icons und Favicon aus dem **Logo-Platzhalter** (`npm run icons`, Originallogo fehlt), gemeinsamer Service Worker `public/sw.js` für Offline-Seite und Push. Gespeichert werden nur öffentliche Programmdateien, Icons und die Offline-Seite – keine Seiten, Daten, Medien, Check-ins oder Benachrichtigungen. Ohne Netz: zweisprachige Offline-Seite. Neue Fassungen: Hinweis „Neue Version verfügbar – Aktualisieren/Später“, kein automatisches Neuladen. „App installieren“ unter `/settings` (Schaltfläche oder Anleitung für iOS/andere Browser).
- **Behoben beim Testen:** Die erste Registrierung des Service Workers hätte die Seite ungefragt neu geladen – jetzt nur nach „Aktualisieren“.
- **Produktionskonfiguration:** zusätzliche Sicherheits-Header (CSP-Grundregeln, HSTS, COOP), interne App nicht indexierbar (`noindex` in Metadaten/Header, `robots.txt`), `npm run check:env` prüft Produktionswerte ohne sie auszugeben, Standalone-Build + `Dockerfile` (ohne Root, Geheimnisse nur zur Laufzeit, Healthcheck) – lokal als Standalone-Server geprüft; ein Docker-Build war in dieser Umgebung nicht möglich. Node 22 (`.nvmrc`, `engines`).
- **Dokumentation:** `DEPLOYMENT.md` (Installation Supabase + Vercel oder Container, Zeitpläne, erster Super-Admin, Abnahme-Checkliste, Updates/Rückfall, Backup-Strategie, Wiederherstellung und -probe, Betrieb, „nie in Produktion“), `PRIVACY.md` (Datenkategorien, Empfänger, Gerät/Offline, umgesetzte Löschfristen, offene Punkte, Betroffenenrechte – ausdrücklich keine Rechtsberatung), `ABLEFY_INTEGRATION.md` (Stand, Schnittstelle, benötigte Unterlagen), `ADMIN_GUIDE.md` (App auf Geräten, Betrieb), README (Dokumentübersicht, Befehle), `ARCHITECTURE.md` §20–21, `SECURITY.md`, `TESTING.md`, `CLAUDE.md`.
- **Tests:** Lint, Typecheck, Prettier sauber · 245 Unit-Tests (neu: `check-env`) · 796 pgTAP · 140 E2E (118 Desktop/Mobil + 22 konfiguriert; neu: Service-Worker-, Manifest-/Header-, `/home`-Tests) · 2 PWA-Tests im Produktions-Build (`test:pwa`: Cache enthält nur statische Dateien, Offline-Seite, Rückkehr online, Manifest/Icons) · Rollen-Durchgänge auf dem QA-Stack erneut für student-demo, private (mobil + Desktop, je 70 Seiten inkl. `/settings` mit Installationskarte) und parent-qa – 0 axe-/Fehlerbefunde · Produktions-Build sauber (512 Seiten) · Standalone-Server lokal geprüft. Gefunden und behoben: der erste Service-Worker-Start löste ein ungewolltes Neuladen der Seite aus; der QA-Stack hinterließ nach Playwright-Läufen eine laufende Datenbank (jetzt `gracefulShutdown`).

## Supabase-Testumgebung (nach Phase 12, freigegeben 2026-12-14)

- **Projekt:** Supabase „Reso“, Region EU (`eu-west-1`, Irland), PostgreSQL 17, kostenloser Tarif. Nur fiktive `[DEMO]`-Daten, **kein Produktivbetrieb**, keine App-Bereitstellung.
- **Eingespielt:** alle 13 Migrationen (protokolliert in `supabase_migrations.schema_migrations`, kompatibel mit `supabase db push`) + Demo-Seed. 93 Tabellen in `public`, alle mit RLS.
- **Sicherheitstests direkt im Projekt:** `npm run db:test:remote` – 797/797 pgTAP-Tests bestanden (jede Datei zurückgerollt, keine Testreste).
- **Auth:** E-Mail-Bestätigung an, Passwort ≥ 10, keine anonymen Anmeldungen, Weiterleitungen nur `http://localhost:3000/{de,en}/auth/callback` (Domain folgt mit dem Deployment). Kein eigener SMTP (eingebauter Versand nur für Tests).
- **Gefunden und behoben** (lokale Nachbildung war großzügiger als echtes Supabase):
  1. `citext` ist in neuen Projekten nicht aktiv → Migration 1 aktiviert es selbst.
  2. **Keine automatischen Tabellenrechte** mehr für Objekte der Migrationen → ohne Korrektur hätte die App in echtem Supabase nicht funktioniert („permission denied“). Neue Migration `20261214000300_explicit_grants.sql` setzt die bisher geprüften Rechte ausdrücklich – strenger als vorher (kein `truncate`/`trigger`/`references`/`maintain` für `authenticated`, nichts für `anon`; 2 neue Tests).
  3. `auth.users.id` ohne Standardwert, Token-Spalten dürfen nicht NULL sein → Test-Hilfen und Seed angepasst.
  Die Nachbildung (`scripts/db/supabase-shim.sql`) verhält sich jetzt in allen drei Punkten wie echtes Supabase.
- **App mit den neuen ausdrücklichen Rechten geprüft:** kompletter QA-Stack-Lauf 30/30 (26 Rollen-Durchgänge mobil + Desktop, 0 Befunde; 4 Datenschutzabläufe), lokal 798 pgTAP.
- **Testkonten im Testprojekt:** die QA-Konten (`@qa.reso.invalid`, `[TEST]`) und Demo-Konten mit eigenem, zufälligem Passwort und eigenem Pepper (nicht die öffentlichen Werte aus dem Repository); Anmeldung gegen Supabase-Auth geprüft.
- **App gegen das Testprojekt geprüft** (`playwright.remote.config.ts`): Rollen-Durchgänge Schüler:in, Lehrkraft, Eltern, Privat, Super-Admin – 302 Seiten, 0 Befunde, keine Serverfehler.
- **GitHub:** privates Repository `ramsauerleonie-lgtm/reso`, Branch `main` hochgeladen (keine Geheimnisse im Verlauf).
- **Zugangstoken:** Das Supabase-Zugangstoken stand einmal im Chatverlauf → nach der Einrichtung in Supabase löschen und bei Bedarf neu erzeugen (nur im Umgebungs-Formular hinterlegen).

## Logo und Demo-Zugang (2026-12-17, Branch `claude/logo-und-demo`)
- **Originallogo** (PNG) ersetzt den Platzhalter in App, App-Icons und Favicon; Seitenleiste schneidet es auf niedrigen Bildschirmen nicht mehr ab.
- **Demo-Zugang** `/demo` für vier Rollen ohne Passwort. Migration `20261217000100_demo_access.sql`, Beispieldaten `supabase/demo.sql`.
- Ohne gesonderte Rückfrage umgesetzt, Einwände jederzeit möglich: Demo nur lesend (gemeinsam genutzte Konten, sonst sähen Besucher:innen Texte anderer) · Schalter standardmäßig aus · bisherige Demo-Konten im Testprojekt werden durch `demo.sql` ebenfalls nur lesend, zum Ausprobieren mit Speichern dienen die `[TEST]`-Konten.
- Behoben: Klassen- und Lektionsseiten der Demo-/Testdaten zeigten „Seite gibt es nicht“ (`z.uuid()` → `z.guid()`); die Browsertests melden solche Seiten jetzt. Außerdem: Schülerliste der Klasse auf dem Handy zu breit, doppeltes Logo im Audioplayer, überlappende Beitrittsanfrage.
- **Noch nicht** im Supabase-Testprojekt eingespielt. Abweichung bekannt: `03 – Design – Reso.pdf` (21 Seiten, mit Lehrkräfte-/Eltern-Screens) ist noch nicht ausgewertet.

## Offen (nach Phase 12)
Teilnahmezertifikate (aus Phase 9 verschoben, Vorlage/Text fehlt), Bilder/Anhänge in Community und Projekten (braucht Prüf- und Löschkonzept für Bilder von Kindern), Wissen, Offline-Lerninhalte (Entscheidung offen), Datenexport/Kontolöschung als Selbstbedienung, direkte Ablefy-Anbindung (wartet auf Dokumentation/Zugang). Nächster Schritt: Inbetriebnahme nach Freigabe.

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
5. **Lehrkräfte** registrieren sich selbst, erhalten die Rolle aber nur per Einladungscode (Schul-Admin/Super-Admin). Freischaltung über Ablefy-Lizenzen wartet auf die offizielle Ablefy-Dokumentation (Phase 10: neutrale Kauf-Schnittstelle vorbereitet).
6. **Codeformat:** Klassencode 8 Zeichen `XXXX-XXXX` (zufällig) statt des lesbaren Musters `JOY-7B-2026` aus der Vorlage, weil lesbare Codes erratbar wären.
7. **Klassencode-Bestätigung** zeigt Schule und Klasse (keine Platz- oder Programmangaben, keine Personendaten).
8. **Fehlerfarbe** von #C94C4C auf #B83E3E abgedunkelt (Kontrast auf hellrotem Hintergrund 4,8:1).

## In Phase 4 getroffen – 1, 2, 4, 6, 7 freigegeben 2026-12-13 (3, 5, 8, 9 ohne gesonderte Rückfrage umgesetzt, Einwände jederzeit möglich)
1. **Von Lehrkräften angelegte Schülerkonten** sind sofort aktive Mitglieder der Klasse (keine zusätzliche Beitrittsbestätigung). Die Lehrkraft gibt einen Anzeigenamen ein; die Oberfläche empfiehlt Vorname oder Alias statt vollständiger Namen (Datensparsamkeit). Die Schüler:in legt die PIN beim ersten Zugang mit dem Einmalcode selbst fest.
2. **Platzzählung:** Ein Platz = eine aktive Schüler:in in einer nicht archivierten Klasse, für die die Lizenz freigeschaltet ist (jede Person zählt je Lizenz einmal). Ist die Grenze erreicht, werden Beitritte, Anlegen, Import und Klassenwechsel abgelehnt.
3. **Ablauf:** Abgelaufene, pausierte oder widerrufene Lizenzen sperren die Inhalte; Konten, Klassen und Zuordnungen bleiben bestehen. Erinnerungen 30 und 7 Tage vor Ablauf werden seit Phase 10 als Benachrichtigung (App, nach Opt-in E-Mail/Push) versendet.
4. **Klasse löschen** nur archiviert, nur durch die Eigentümer:in (oder `classes.manage_all`), mit Eingabe des Klassennamens. Gelöscht werden Klasse, Mitgliedschaften, Codes und Zuordnungen; Schülerkonten bleiben bestehen (Kontolöschung kommt mit Datenexport/Löschung). **Aufbewahrungsfristen müssen mit der Schule / dem Datenschutzbeauftragten festgelegt werden.**
5. **Übertrag ins neue Schuljahr:** neue Klasse mit Lehrkräften, aktiven Schüler:innen und Programmfreischaltungen; alte Klasse wird archiviert, Klassencodes werden nicht übernommen.
6. **„Geschützter CSV-Export“** der Zugangscodes: Die Datei entsteht nur im Browser (keine Kopie auf dem Server), Zellen sind gegen Formel-Injektion geschützt, ein Hinweis fordert sichere Aufbewahrung und Löschung. Kein passwortgeschütztes Archiv (würde ein zusätzliches Paket bzw. Passwortverteilung erfordern). Codes sind nach dem Schließen nicht erneut abrufbar – nur neu ausstellbar.
7. **Lizenz-Aktivierungscodes:** 16 Zeichen, Gültigkeit bis 365 Tage, einlösbar nur von Erwachsenen-Konten (Lehrkraft, Eltern, Privat) als persönliche Lizenz; Schullizenzen vergibt die Administration direkt. Kauf-Schnittstelle seit Phase 10 vorbereitet; Ablefy-Adapter folgt mit Dokumentation.
8. **Import:** höchstens 200 Zeilen je Import, CSV (Komma/Semikolon/Tab) und XLSX bis 2 MB; das Protokoll speichert nur Zeilennummern und Status, keine Namen.
9. **Produkte:** Die vier Programme sind als Produkte angelegt; „Resonanz Basics“ nur als unveröffentlichter Entwurf. Englische Produkttitel sind noch die deutschen Namen, bis offizielle Titel vorliegen.

## In Phase 5 getroffen – freigegeben 2026-12-13
1. **Basis der monatlichen Freischaltung:** erste Freischaltung des Programms für die Klasse (`first_enabled_at`, bleibt beim Aus-/Einschalten erhalten) bzw. Beginn der persönlichen Lizenz – das frühere Datum zählt. Beim Übertrag ins neue Schuljahr beginnt die neue Klasse neu; bereits begonnene Module bleiben verfügbar.
2. **Lehrkraft-Vorschau:** Lehrkräfte mit nutzbarer Lizenz sehen alle Module (auch gesperrte) und die Lehrkraft-Materialien; ihre Vorschau zählt nicht als Lernfortschritt.
3. **Wochenziel = 5** abgeschlossene Einheiten (zentral in `app_settings`, später im CMS änderbar). „Wochenbalance“ und Lernring = erledigt/Ziel, max. 100 %.
4. **„Tage in Resonanz“**: Folge von Tagen mit mindestens einer abgeschlossenen Einheit; kein Verlust-Hinweis, keine Strafe, kein Vergleich mit anderen.
5. **Modultitel 5–13** als `[PLATZHALTER]`, alle Module bleiben Entwürfe, bis Inhalte im CMS (Phase 9) vorliegen. Im Seed sind nur Module 1–3 (DE) als Demo veröffentlicht.
6. **Zuordnungsübung per Auswahlliste** statt Drag-and-drop (tastatur- und screenreadertauglich); Drag-and-drop kann ergänzend folgen.
7. **Lehrkräfte sehen** je Schüler:in nur Anzahl abgeschlossener Module und das Datum der letzten Lernaktivität – keine Übungsantworten, Notizen oder Reflexionen.
8. **Eltern-Materialien** sind bis Phase 8 nur für die Inhaltsverwaltung sichtbar.
9. **Demo-Medien** technisch erzeugt (Ton/Farbfläche), deutlich als `[DEMO]` markiert.

## In Phase 6 getroffen
Vorab freigegeben (2026-12-13): Freitexte zusätzlich verschlüsselt · Teilen mit einer ausgewählten Lehrkraft · allgemeiner Hilfe-Hinweis + Platzhalter · Punkte nur für Lernen und erreichte Ziele.
Ohne gesonderte Rückfrage umgesetzt, freigegeben 2026-12-13:
1. Mehrere Check-ins pro Tag möglich (max. 10/Tag), jederzeit bearbeit- und löschbar; Löschen entfernt auch Freigaben und Protokoll.
2. „Immer privat“ sperrt Teilen auch serverseitig; bestehende Freigaben bleiben bis zum Widerruf.
3. Lehrkräfte sehen die aktuelle Fassung eines geteilten Eintrags (mit Hinweis „Geändert“).
4. Stärken/Interessen sind freie Einträge (keine vorgegebenen Listen, um keine Inhalte zu erfinden).
5. Abzeichen-Namen sind beschreibend („Erstes Modul“, „7 Lerntage“) und später im CMS änderbar; Punkte: Einheit 10, Modul 25, Ziel 20 (`app_settings`).
6. Teilnahmezertifikate folgen mit dem CMS (Phase 9).

## In Phase 7 getroffen
Vorab freigegeben (2026-12-13): schulübergreifend nur vorab moderiert · Pseudonym + Moderation · keine 1:1 Erwachsene–Kind · Text zuerst.
Ohne gesonderte Rückfrage umgesetzt, freigegeben 2026-12-13:
1. Meldungen zu privaten Schülernachrichten bearbeitet nur die globale Moderation (nicht die Lehrkraft), Meldungen in Klassen-/Schulräumen auch die zuständigen Lehrkräfte.
2. Wer meldet, bleibt für die Moderation unsichtbar.
3. Höchstens 3 angeheftete Beiträge je Raum.
4. Einschränkungen (nur lesen) 1–30 Tage; aussprechen dürfen globale Moderation und Klassenlehrkräfte für eigene Schüler:innen; die Person wird informiert. Keine automatischen Sanktionen.
5. Eigene Gruppen (Projekt-/Programmgruppen) legen nur Lehrkräfte an, Mitglieder nur aus der eigenen Schule.
6. Lehrkräfte- und Elternräume gibt es zusätzlich schulübergreifend (nur Erwachsene).
7. Community-Regeln als `[ENTWURF]` (Version „draft-2026-12“), Zustimmung vor dem ersten Beitrag; bei neuer Version erneut.

**Offen (Freigabe/Klärung):** Rechtsgrundlage für das Aufdecken anonymer Beiträge (Schule/DSB) · endgültiger Regeltext · Aufbewahrungsdauer von Meldungen und Nachrichten · ggf. automatisches Ausblenden nach mehreren Meldungen · Push-Benachrichtigungen (umgesetzt in Phase 10/12, inhaltsleer).

## In Phase 7a getroffen
Vorab freigegeben (2026-12-13): Lehrkräfte legen an + Ideen von Schüler:innen · schulübergreifend nur mit Zustimmung beider Schulen · Ergebnisse stufenweise mit Freigabe · Punkte nur für erledigte Aufgaben (+ einmalig Projektabschluss).
Ohne gesonderte Rückfrage umgesetzt, freigegeben 2026-12-13:
1. Material nur als Text und https-Links; Dateien/Bilder erst mit Medienprüfung (Phase 9).
2. Für Klasse/Schule freigegebene Ergebnisse zeigen Projekt- und Gruppennamen, aber keine Personennamen. „Schule“ umfasst bei schulübergreifenden Projekten alle beteiligten Schulen.
3. Ändert eine Schüler:in ein freigegebenes Ergebnis, ist es wieder nur für Mitglieder sichtbar, bis die Lehrkraft erneut freigibt.
4. Aufgabenpunkte erhält die zuständige Person (bei Aufgaben ohne Zuständigkeit, wer sie erledigt) – nur Lernende, je Aufgabe einmal.
5. Schüler:innen dürfen Aufgaben und Ergebnisse anlegen; Meilensteine, Material, Projektgruppen, Updates und Mitglieder verwalten nur Projektlehrkräfte. Status, Partnereinladung und Löschen nur Lehrkräfte der Trägerschule; Partner-Lehrkräfte verwalten nur Mitglieder ihrer eigenen Schule.
6. Zugriff endet automatisch, wenn eine Person die Schule verlässt (nicht mehr aktive Klasse) oder die Partnerschaft endet. Schüler:innen verlassen Projekte nicht selbst (Lehrkraft entfernt).
7. Eine Community-Einschränkung („nur lesen“) gilt auch in Projekten; die Zustimmung zu den Community-Regeln ist für Projekte nicht nötig.
8. Klassenlehrkräfte sehen bei Ideen den Anzeigenamen der vorschlagenden Person.
9. Demo-Schulen können nur mit Demo-Schulen zusammenarbeiten.
10. Grenzen: 200 Mitglieder, 300 Aufgaben, 30 Meilensteine, 20 Gruppen, 50 Materialien, 100 Ergebnisse, 5 Partnerschulen je Projekt; 20 neue Projekte/Tag je Lehrkraft; 10 offene Ideen bzw. 5 neue/Tag je Schüler:in.

## In Phase 8 getroffen
Vorab freigegeben (2026-12-13): Lernfortschritt + Transparenz für das Kind · Materialien nur aus Programmen des Kindes · Impuls als CMS-Feld mit Platzhalter · private Teilnehmer:innen vorerst ohne Community/Nachrichten.
Ohne gesonderte Rückfrage umgesetzt, freigegeben 2026-12-13:
1. Wochenwerte zählen jede Lerneinheit nur beim ersten Abschluss; Zeitraum höchstens 52 Wochen (Oberfläche 4/8/12/26), Wochen beginnen montags (Zeitzone Europe/Vienna).
2. Abgeschlossene Module erscheinen mit Datum (ohne Uhrzeit); begonnene Module und einzelne Lerneinheiten werden nicht aufgelistet.
3. Eltern sehen Klasse und Schule des Kindes, aber keine Lehrkräfte oder Mitschüler:innen.
4. Kinder sehen verbundene Elternkonten, können die Verbindung aber nicht selbst lösen (Jugendschutz) – sie wenden sich an die Lehrkraft; Eltern selbst und Support (`users.manage_roles`) können lösen.
5. Lehrkräfte sehen Eltern-Materialien nicht automatisch (nur Inhaltsverwaltung), wie bisher.
6. Impulse wechseln wöchentlich unter den gültigen veröffentlichten Impulsen einer Sprache; Pflege per RPC, Oberfläche im CMS (Phase 9).
7. Private Teilnehmer:innen sehen auch keine Projekte; Eltern sehen keine Projekte (nur Schule).

## In Phase 9 getroffen
Vorab freigegeben (2026-12-13): Medien in Supabase Storage (privat, EU, keine Umwandlung, Video bis 2 GB) · einfache Formatierung ohne HTML · Support minimal ohne Übernahme (Stammdaten/Rollen/Lizenzen/Anfragen, nie private Inhalte; Anhänge nur Erwachsene, Bild/PDF bis 5 MB) · Umfragen/Kalender als Phase 9a.
Ohne gesonderte Rückfrage umgesetzt, freigegeben 2026-12-14:
1. Fassungen sichern den Stand **vor** jeder Änderung (höchstens 50 je Element); Wiederherstellen sichert vorher den aktuellen Stand.
2. Neue Programme starten als Entwurf und legen ein unveröffentlichtes Produkt (Schlüssel aus der Kurzadresse) für Lizenzen an; das Produkt wird nur mitgelöscht, solange es keine Lizenzen hat.
3. Löschen nur für Entwürfe ohne Lernspuren; alles andere wird archiviert (für Lernende unsichtbar, Fortschritt bleibt).
4. Übungsart und Inhaltsart sind nicht mehr änderbar, sobald Antworten bzw. Übungen existieren; Auswahl-IDs sind in beiden Sprachen gleich.
5. Medien: Dauer wird im Browser ermittelt; Hochladen in einem Schritt (ohne Fortsetzen bei Abbruch); Bilder in Texten sind nur sichtbar, wenn der Inhalt sichtbar ist; Bildtitel dient als Alternativtext.
6. Support: Datenschutzanfragen automatisch „hoch“; höchstens 5 neue Anfragen/Stunde und 10 offene je Person; Antwort des Supports setzt „Wartet auf Antwort“, Antwort der anfragenden Person öffnet erledigte Anfragen wieder; Anhänge werden 90 Tage nach Abschluss gelöscht (Zeitplan `cleanup` seit Phase 10).
7. Benutzersuche: E-Mail nur als vollständige Adresse und nur bei Erwachsenen; Sperren nur mit Begründung (protokolliert), nie das eigene Konto; Schülerkonten erhalten keine weiteren Rollen.
8. Einstellungen: nur Wochenziel (1–50) und Punktewerte (0–100); weitere Schlüssel nur per Migration.
9. Admin-Kennzahlen zählen keine Demo-Konten/-Schulen und enthalten keine Stimmungs- oder Inhaltsdaten.
10. Hilfe enthält nur Bedienhinweise zur App (keine Inhalte der Resonanzmethode, keine Rechtsauskünfte).

## In Phase 9a getroffen
Vorab freigegeben (2026-12-14): Umfragen durch Admins (global/Schule) und Lehrkräfte (eigene Klassen), Schüler:innen nur anonym, namentlich nur Erwachsene · anonyme Ergebnisse ab 5, Freitext ab 10 (zufällig, ohne Zeitstempel), CSV anonym nur Zusammenfassung · Veranstaltungen durch Admins und Lehrkräfte (eigene Klasse/Schule), Schüler:innen nur Klasse/Schule mit Selbst-Anmeldung, Meeting-Links nur https und nur für Angemeldete · Feedback ohne Namen, keine Antworten.
Ohne gesonderte Rückfrage umgesetzt, freigegeben 2026-12-14:
1. Wiederkehrende Umfragen: eine Antwort je Kalenderwoche (ab Montag) bzw. Kalendermonat, Zeitzone Europe/Vienna; die Auswertung zeigt standardmäßig die letzte Runde mit Antworten, frühere Runden wählbar.
2. Nach der ersten Antwort sind Fragen, Zielgruppe, Anonymität und Wiederholung fest (Titel, Text, Zeitraum bleiben änderbar); „zurück zu Entwurf“ nur ohne Antworten. Löschen einer Umfrage entfernt alle Antworten (protokolliert).
3. Rechte: `content_manager` und `super_admin` erhalten `surveys.manage`, `events.manage`, `feedback.read` (global, also auch Klassenumfragen von Lehrkräften – Auswertung nur mit den Mindestzahlen); `school_admin` erhält `surveys.manage` und `events.manage` für die eigene Schule. Lehrkräfte verwalten nur eigene Umfragen/Veranstaltungen.
4. Veranstaltungen: höchstens 14 Tage Dauer; Anmeldung endet spätestens mit Beginn; Abmelden jederzeit; mit Anmeldungen nur absagen statt löschen; Verwaltende sehen Anzeigename + Rolle der Angemeldeten, Teilnehmende sehen einander nicht.
5. Eltern sehen Schul-/Klassentermine und -umfragen nur, solange ein verknüpftes Kind aktiv in dieser Schule/Klasse ist; private Teilnehmer:innen nur globale.
6. Erinnerungen 1 Stunde oder 1 Tag vorher, in der App (Heute/Benachrichtigungen), seit Phase 10 nach Opt-in auch per E-Mail/Push.
7. Kalenderexport nur als Datei-Download, kein Abo-Link (bräuchte einen dauerhaften Zugangsschlüssel in der URL).
8. Feedback: nur Datum (ohne Uhrzeit) und Rolle; höchstens 10 je Stunde; Übungs-Feedback bei Inhalten mit genau einer Übung, sonst Feedback zum Inhalt.
9. Rate-Limits: 30 neue Umfragen/Tag, 30 Antworten/Stunde, 50 neue Veranstaltungen/Tag, 30 Anmeldungen/Stunde je Person.
10. Namentlicher Export enthält Anzeigename und Datum der Antwort und wird im Audit protokolliert.

## In Phase 10 getroffen – alle freigegeben 2026-12-14
Vorab freigegeben (2026-12-14): Ablefy „neutral + manuell“ (Kauf-Schnittstelle ohne erfundene Endpunkte, Testmodus, Ablefy gesperrt bis Doku/Zugang) · E-Mail über beliebigen SMTP-Anbieter, nur an Erwachsene nach Opt-in, ohne private Inhalte · Push optional, nur nach Zustimmung, nur Erwachsene, ohne Inhalt · KI vorbereitet und aus, Assistent ohne Zugriff auf Check-ins/Reflexionen, Schüler:innen erst nach erneuter Freigabe, KI-Moderation nur als Hinweis ohne Namen.
Ohne gesonderte Rückfrage umgesetzt (Einwände jederzeit möglich):
1. Sechs Bereiche für Einstellungen (Lernen, Nachrichten, Veranstaltungen & Umfragen, Lizenzen, Projekte, Verwaltung); Standard: In-App an, E-Mail/Push aus; Mitteilungen der Verwaltung sind in der App nicht abschaltbar.
2. Nachrichtenhinweis höchstens einmal je Unterhaltung und Tag, ohne Inhalt, nicht an die Absender:in.
3. Globale Veranstaltungen/Umfragen erzeugen keine Massenhinweise (erscheinen im Kalender bzw. unter „Umfragen“); Klassen-/Schulbereiche benachrichtigen die Zielgruppe.
4. Lizenzablauf: Hinweise 30 und 7 Tage vorher an die Inhaber:in bzw. die Schuladministration; sachlich, ohne Druck.
5. Neue Module: Hinweis innerhalb von 3 Tagen nach der monatlichen Freischaltung (Zeitplan stündlich).
6. Aufbewahrung: gelesene Hinweise 90 Tage, alle Hinweise höchstens 365 Tage, Versandprotokoll 30 Tage; nicht zustellbare Einträge verfallen nach 7 Tagen.
7. E-Mails sind reiner Text (kein HTML): Art, öffentlicher Titel (z. B. Termin, Produkt, Mitteilung der Verwaltung), Link, Abbestellhinweis; nie Nachrichteninhalte, Check-ins oder Namen anderer.
8. Push: höchstens 10 Geräte je Person; abgelaufene Abos werden automatisch entfernt; eigener Service Worker nur für Push, ohne Cache.
9. Mitteilungen der Verwaltung: `super_admin` global, `school_admin` für die eigene Schule (Rollen Schüler:innen/Lehrkräfte/Eltern; Private nur global); 10 je Tag; Audit mit Empfängerzahl (ohne Namen).
10. Käufe: Zuordnung nur über die bestätigte E-Mail eines Erwachsenenkontos (nicht Demo); E-Mail wird nach Zuordnung/Ignorieren gelöscht und im Protokoll maskiert. Kauf legt Lizenz mit der Standardlaufzeit des Produkts an, Verlängerung verlängert ab dem späteren Zeitpunkt (Ende/heute), Rückerstattung widerruft, Ablauf beendet, Kündigung wird nur protokolliert (Zugang bis Laufzeitende). Produktkennung in der vorhandenen Spalte `ablefy_product_ref`.
11. Zeitpläne als geschützte Route (`/api/cron/[job]`, `CRON_SECRET`): `dispatch` alle 5–15 Minuten, `scheduled` stündlich, `cleanup` täglich; die Plattform (z. B. Vercel Cron, Supabase pg_cron/Edge-Funktion) wird in Phase 12 festgelegt.
12. KI-Adapter für Anthropic Claude (offizielles SDK); aktiv nur mit `AI_PROVIDER=anthropic`, `ANTHROPIC_API_KEY` **und** Admin-Schalter. Modell per `AI_MODEL` (Standard `claude-opus-5-5`, das leistungsfähigste aktuelle Modell; günstigere Modelle wählbar – Kostenfrage bei der Aktivierung); bei Ablehnungen leitet der Anbieter serverseitig auf ein Ausweichmodell um. Assistent: Verlauf nur im Browser, höchstens 20 Beiträge à 2000 Zeichen, 20 Anfragen je Stunde, Notruf-Hinweis (112).
13. KI-Moderation: Prüfung im Hintergrund nach dem Veröffentlichen; Ergebnis nur Kategorien (Mobbing, Beleidigung, Diskriminierung, Bedrohung, Unangemessen, persönliche Daten, Spam) in einer Prüfliste für die globale Moderation; „Geprüft – erledigt“ wird protokolliert.
14. `/settings` ist eine Übersicht (Benachrichtigungen, Datenschutz & Freigaben); die Lizenzseite zeigt den Aktivierungscode nicht erneut (nur gehasht gespeichert), sondern einen Hinweis.

## In Phase 11 getroffen – freigegeben 2026-12-14
1. Eigener lokaler QA-Stack (Supabase-Nachbildung) statt Docker/Supabase CLI, nur für Tests; ersetzt nicht die einmalige Prüfung gegen ein echtes Supabase-Projekt vor dem Einsatz.
2. Fiktive QA-Konten unter der nicht zustellbaren Domain `qa.reso.invalid`, gekennzeichnet mit `[TEST]`; nur in `fixtures.sql`, nicht im Seed.
3. Begrüßung nach Tageszeit (5–10 Uhr „Guten Morgen“, ab 18 Uhr „Guten Abend“, sonst „Hallo“; Zeitzone Europe/Vienna) wie Tafel 03.
4. Aktive Segment-Reiter (Programm, Wachstum, Klassen) Navy statt weiß, wie Tafel 05/08; CMS-Reiter unverändert.
5. Profil zeigt „Meine Programme“ (Titel, Klasse, Fortschritt in %) wie Tafel 10.

## In Phase 12 getroffen
Ohne gesonderte Rückfrage umgesetzt (Einwände jederzeit möglich):
1. Offline nur Offline-Seite + Programmdateien; **keine Offline-Lerninhalte** (siehe „Zur Entscheidung“).
2. Service Worker nur im Produktions-Build; Updates erst nach Bestätigung („Aktualisieren“/„Später“), Update-Prüfung stündlich und beim Zurückkehren in die App.
3. Installierte App startet über `/home` im Bereich der Rolle, ohne Anmeldung auf der Startseite.
4. App-Icons aus dem bestehenden Logo-Platzhalter (goldener Kreis, „R“) – werden ersetzt, sobald das Originallogo vorliegt.
5. Interne App: nicht indexierbar (Metadaten, Header, `robots.txt`).
6. CSP ohne Skript-Regeln (Nonce-CSP würde alle Seiten dynamisch machen); HSTS 2 Jahre.
7. Zwei Bereitstellungswege dokumentiert (Vercel EU / eigener Container), Empfehlung offen bis zur Entscheidung über Kosten und Hosting.
8. Backup-Vorschlag: tägliche Supabase-Backups + eigener verschlüsselter Dump, 30 Tage täglich / 12 Monate monatlich, PITR empfohlen, halbjährliche Wiederherstellungsprobe; Schlüssel getrennt vom Backup.
9. Offline-Seite enthält ihre Texte (DE/EN) direkt, da offline keine Übersetzungsdateien geladen werden.

**Zur Entscheidung vor der Inbetriebnahme:**
- Hosting: Vercel (EU) oder eigener Server/Container; Supabase-Tarif (Backups, PITR, Dateigrößen-Limit); Zeitplan-Plattform.
- Offline-Lerninhalte: ja/nein und welche (z. B. nur Audios ausgewählter Module, Lizenzprüfung beim Wiederverbinden) – betrifft Lizenzen, Datenschutz und Speicher auf Geräten.
- Aufbewahrungsfristen für Audit-Log, Community-Inhalte, Nachrichten, inaktive Konten und Backups (`PRIVACY.md` §5).

## Noch offen
- Modulanzahl School of Joy: Vorlage zeigt 12, Prompt nennt 13. Umsetzung CMS-gesteuert; Seed mit 13 Platzhaltermodulen, bis bestätigt.

## Fehlende Materialien / Zugangsdaten
- Logo als SVG (PNG-Original ist eingebaut, seit 2026-12-17).
- Vollständige 21-seitige PDF bzw. Designs für Nicht-Schüler-Rollen (falls vorhanden).
- Bestätigte Hilfsangebote (DE/AT/CH) für den Hilfe-Hinweis.
- Offizielle Modultitel 5–13 und alle Lerninhalte, Medien, Workbooks.
- Supabase-Projekt (URL, anon key, service role key) und SMTP-Versand für Bestätigungs-E-Mails. Ohne Projekt sind die Auth-Abläufe nur gegen die lokale Nachbildung getestet.
- Domain (intern) und TLS-Zertifikat bzw. Hosting-Zugang.
- Ablefy-Zugang + offizielle API-/Webhook-Dokumentation (Ereignisse, Felder, Signaturverfahren) – erst dann wird der Adapter umgesetzt.
- E-Mail-Versand (SMTP-Zugang eines Anbieters mit EU-Verarbeitung + AV-Vertrag), VAPID-Schlüssel für Push, Zeitplan-Plattform.
- Optional KI-Anbieter: Entscheidung über Nutzung, Modell/Kosten und AV-Vertrag; Zustimmung von Schule/DSB vor Aktivierung.
- Rechtstexte: Impressum, Datenschutzerklärung, Nutzungsbedingungen, AV-Verträge; Verzeichnis der Verarbeitungstätigkeiten und Datenschutz-Folgenabschätzung (Grundlage: `PRIVACY.md`).
- GitHub-Repository als dauerhafter Speicherort (Container ist vergänglich).

## Bekannte Einschränkungen
- **Nicht gegen ein echtes Supabase-Projekt getestet:** Datenbanklogik gegen PostgreSQL 16 + Nachbildung; Anmeldung, Rollen und RLS gegen die lokale Supabase-Nachbildung (Phase 11); echte E-Mail-Links, Storage-Uploads und Realtime erst bei der Inbetriebnahme prüfbar (kein Docker/Supabase in dieser Umgebung).
- Demo-Zugang (`/demo`): nur lesend, standardmäßig aus (`DEMO_ACCESS_ENABLED`); Medien der Demo-Inhalte sind Platzhalter.
- Wissen: Platzhalter („Dieser Bereich wird gerade aufgebaut“).
- Klassenansicht verlinkt auf „Projekt für diese Klasse“ und die Projektideen; ein eigener Reiter „Aktivitäten“ folgt bei Bedarf.
- CMS: Freischaltmodus und Tage je Modul sind im Formular pflegbar; einzelne manuelle Freischaltungen (`admin_set_module_unlock`) haben noch keine eigene Oberfläche.
- Große Uploads: ein einzelner Upload pro Datei (signierte URL, gültig 2 h); bei Abbruch neu starten. Das globale Dateigrößen-Limit des Supabase-Projekts muss ≥ 2 GB sein, sonst gilt das kleinere Limit (siehe `ADMIN_GUIDE.md`).
- Vorschau aus dem CMS zeigt die Lernansicht: Modul- und Inhaltsentwürfe sind für die Redaktion sichtbar, Programme erst nach dem Veröffentlichen (die Vorschau-Schaltfläche erscheint deshalb nur bei veröffentlichten Programmen).
- Zeitpläne (Versand, Erinnerungen, Löschfristen inkl. Support-Anhänge) laufen erst, wenn eine Plattform `/api/cron/*` mit `CRON_SECRET` aufruft (Einrichtung: `DEPLOYMENT.md`). Kein Kalender-Abo (nur Datei-Download).
- E-Mail/Push nicht gegen echte Dienste getestet (keine Zugangsdaten); Versandlogik, Warteschlange und Abbestellen sind per pgTAP/Unit geprüft. Die E-Mail-Bestätigung bei der Registrierung versendet weiterhin Supabase Auth (eigene SMTP-Einstellung im Supabase-Projekt).
- Push und PWA nutzen seit Phase 12 einen gemeinsamen Service Worker (`/sw.js`). Installation auf echten iOS-/Android-Geräten noch nicht geprüft (Abnahme-Checkliste).
- Container-Build (`Dockerfile`) nicht ausgeführt (Docker-Registry hier nicht erreichbar); der Standalone-Server wurde lokal geprüft.
- Ablefy: keine direkte Anbindung (Webhook antwortet 501); Freischaltung per Aktivierungscode/Admin. Der Testmodus darf in Produktion nicht aktiv sein.
- KI nicht gegen den Anbieter getestet (kein Schlüssel); der Adapter ist typgeprüft. Der Systemprompt ist eine Schutzmaßnahme, keine Garantie – Antworten können fehlerhaft sein.
- Bei großen Mitteilungen der Verwaltung (sehr viele Empfänger:innen) läuft das Anlegen in einer Transaktion; für Tausende Empfänger:innen ggf. später in Stapel aufteilen.
- Umfragen: Mindestzahlen schützen vor direkter Zuordnung, bei sehr kleinen Gruppen und wenigen Fragen sind Rückschlüsse aus dem Kontext trotzdem nicht völlig ausgeschlossen – Lehrkräfte sollten keine identifizierenden Fragen stellen.
- Workbook: Foto-Upload von Arbeitsblättern noch nicht umgesetzt (braucht Speicher-/Löschkonzept für Bilder von Kindern).
- Autosave von Antworten/Notizen hat keine eigene Ratenbegrenzung (Größe begrenzt: 8 000 bzw. 5 000 Zeichen); Supabase-API-Limits greifen.
- Medien: keine Kapitelmarken; keine Offline-Speicherung von Medien oder Antworten (Offline-Lerninhalte nicht freigegeben).
- Rechtstexte (Nutzungsbedingungen, Datenschutzerklärung) sind als [PLATZHALTER] gekennzeichnet; die Einwilligung speichert Version `entwurf-1`.
- Bewusste Abweichungen von der Vorlage aus Barrierefreiheitsgründen (Navy statt Weiß auf Gold, dunklere Formularrahmen): siehe `DESIGN_SYSTEM.md` §2.
- Sprachumschalter reagiert erst nach dem Laden des JavaScripts (Hydration).
- Mockup-Darstellungen mit KI-Artefakten wurden nicht übernommen (z. B. Logo).
- Designabweichungen (bewusst, Phase 11): Seitentitel „Fortschritt“/„Profil“ statt „Dein Fortschritt“/„Mein Profil“ (kürzer, passt zur Tab-Bezeichnung); Fortschritts-Kopfbereich ohne Illustration (keine Originalgrafik); kein eigener Bereich „Meine Klasse“ im Profil (Klasse steht bei den Programmen).
- QA-Durchgang gegen die Supabase-Nachbildung: Storage (Medien, Anhänge) und Realtime sind dort nicht nachgebildet und nur über pgTAP/Unit geprüft.

## Sicherheitsprüfungen
- Phase 11: Rollen-Durchgang mit echter Anmeldung (RLS aktiv) für alle 13 Rollen/Untergruppen; Abläufe Check-in-Privatsphäre, Mandantentrennung, Klassenbeitritt mit Bestätigung, Eltern nur eigenes Kind. Kein externer Penetrationstest.
- Phase 10: Hinweise nur für Eigentümer:in; E-Mail/Push nur für bestätigte Erwachsene außerhalb der Demo, erneute Prüfung beim Versand; Push ohne Inhalt; Versand, Zeitpläne und Kaufeingang nur mit Service-Rolle bzw. `CRON_SECRET` (konstanter Vergleich, ohne Geheimnis immer 401); Kaufeingang idempotent, Testmodus nur fiktive Adressen, Protokoll maskiert und nur mit `licenses.manage`; Ablefy-Webhook gesperrt; KI aus, Schüler:innen nicht freischaltbar, nur Texte Erwachsener an den Anbieter, keine Speicherung von Gesprächen, keine automatischen Sanktionen (pgTAP + Unit + E2E).
- Phase 9a: Zielgruppen serverseitig (Bereich, Rolle, Klasse/Schule, aktives Konto, Demo); Schüler:innen nur anonym (CHECK + RPC); anonyme Antworten ohne Person/Datum, Ergebnisse erst ab 5 bzw. Freitext ab 10, kein Rohexport anonym; Feedback ohne Personenbezug; Meeting-Links nur https und nur für Angemeldete; Teilnehmendenliste nur für Verwaltende; Kalenderdateien nur mit Sitzung (pgTAP + Unit + E2E).
- Phase 9: Redaktion nur mit `content.manage`, Veröffentlichen nur mit `content.publish`; Medien-Typ/Größe in Browser, Zod und Datenbank; Speicherpfade nie an den Client; Bilder nur über sichtbare Inhalte; Texte nie als HTML (XSS-Tests); Support ohne Zugriff auf private Inhalte, interne Notizen nur für Support, keine Anhänge von Kindern; Benutzerdetails nur Stammdaten, E-Mail nur bei Erwachsenen; Selbstschutz bei Rollen/Sperre (pgTAP + Unit + E2E).
- Phase 8: Elternansicht nur über RPCs mit `is_parent_of` + aktive Konten + Demo-Trennung; keine Rohdaten (Fortschritt, Ereignisse, Antworten) für Eltern lesbar; Materialien/Medien nur für freigeschaltete Module eines verknüpften Kindes (pgTAP + Unit + E2E).
- Phase 6: Eigentümer-RLS auf allen persönlichen Tabellen (inkl. Super-Admin/Support ausgeschlossen), Klartext-Sperre per CHECK, AES-GCM mit Bindung an Person/Feld, Teilen nur über geprüfte Funktion, Abrufprotokoll, Grenzen (pgTAP + Unit + E2E).
- Phase 5: Inhalte nur mit Lizenz + Freischaltung, Entwürfe unsichtbar, Medienpfade nur serverseitig, signierte URLs kurz gültig, Übungsantworten/Notizen nur für die Eigentümer:in (auch nicht für Super-Admins), Lehrkraft-Übersicht nur aggregiert (pgTAP + E2E).
- Phase 4: Mandantentrennung, Platzgrenzen, Lizenzstatus, Demo-Trennung für Lizenzen/Zuordnungen, gesperrte Konten, einmalige Codeanzeige, Rate-Limits beim Anlegen/Import/Einlösen (pgTAP + Unit).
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
1. Entscheidungen vor der Inbetriebnahme treffen (Hosting, Supabase-Tarif, Offline-Lerninhalte, Aufbewahrungsfristen – siehe „In Phase 12 getroffen“).
2. GitHub-Repository als dauerhafter Speicherort einrichten (nach Freigabe).
3. Supabase-Projekt (EU) anlegen und App nach `DEPLOYMENT.md` in einer **Testumgebung** in Betrieb nehmen; Abnahme-Checkliste §2.6 durchgehen (erste Prüfung gegen echtes Supabase).
4. Geheimnisse erzeugen und sicher verwahren (`PRIVATE_CONTENT_KEYS`, `STUDENT_PASSWORD_PEPPER` getrennt vom Backup).
5. Originallogo, offizielle Modultitel/Inhalte/Medien, Hilfsangebote, Rechtstexte bereitstellen.
6. Community-Regeltext und Rechtsgrundlage für das Aufdecken mit Schule/DSB klären.
7. SMTP-Anbieter, VAPID-Schlüssel wählen; Ablefy-Dokumentation/Zugang bereitstellen; über KI-Nutzung entscheiden.
8. Produktives Deployment erst nach ausdrücklicher Freigabe.
