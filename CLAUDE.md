# CLAUDE.md – RESO | Resonanz Valley

Dauerhafte Projektregeln für alle Claude-Code-Sitzungen. Vor jeder Arbeit lesen, ebenso `PROJECT_STATUS.md`.

## Vision
Geschützter digitaler Entwicklungsraum für Schüler:innen, Lehrkräfte, Eltern, Schulen und private Teilnehmer:innen; verbindet digitales Lernen mit der Resonanzmethode.
Leitsatz: „Einzigartigkeit entdecken. Miteinander wachsen. Selbstständig denken.“ / „Discover your uniqueness. Grow together. Think independently.“
Keine klassische Schulplattform, kein Leistungsdruck.

## Architektur
Next.js App Router + TypeScript strict, Tailwind + CSS-Tokens, shadcn/ui, Lucide, Supabase (Postgres, Auth, Storage, Realtime, RLS), next-intl (de Standard, en), Zod, Recharts, Vitest, Playwright, PWA. Details: `ARCHITECTURE.md`, `DATABASE.md`.

## Designreferenz (verbindlich)
- Quelle: `docs/design/03 - Design - Reso.docx`, Tafeln `docs/design/boards/board-01..11.png`. Analyse und Routenzuordnung: `DESIGN_REFERENCE.md`.
- Die Vorlage enthält nur Schüler-Screens. Alle anderen Screens werden aus demselben Designsystem abgeleitet – keine alternative CI.
- Nicht nachbauen: Smartphone-Rahmen, Statusleiste, Tafelüberschriften.
- Farben nur über Tokens (`src/styles/tokens.css`). Gold #FCBC28 = Aktivierung/Anmeldung/Speichern von Verwaltung; Navy #003060 = Lernen starten, Check-in, Übungen, Posten; Sekundär = weiß + Navy-Rahmen; Destruktiv = weiß + roter Rahmen + Bestätigungsdialog.
- Mobil: fixer Header + fixe Bottom-Tab-Bar mit 5 rollenabhängigen Tabs, Safe Areas, **kein Hamburger, keine Seitenleiste**. Desktop: permanente linke Sidebar.
- Vermeiden: violette Verläufe, Neon, übertriebene Rundungen/Animationen, Ranglisten, generische SaaS-Optik.
- Logo: Originaldateien in `docs/design/logo/`, freigestellt in `public/brand/` (App-Icons daraus per `npm run icons`). Nie nachzeichnen oder umfärben; im Dark Mode steht es auf weißer Fläche. SVG fehlt noch.

## Rollen
admin (Untergruppen: super_admin, content_manager, support, moderator, school_admin, license_manager) · teacher · student · parent · private_participant. Rollen nur in `user_roles`, nie vom Nutzer änderbar.

## Sicherheit & Datenschutz (nicht verhandelbar)
- Jede Mutation: Zod-Validierung + serverseitige Berechtigungsprüfung + RLS.
- Check-ins, Reflexionen, Tagebuch, private Übungsantworten, private Nachrichten: nur Eigentümer:in. Lehrkräfte/Eltern/Admins nur über ausdrückliche, protokollierte Einzelfreigabe. Nie in Statistiken, nie an KI-Provider, nie im Offline-Cache.
- Keine Diagnosen, keine Bewertung psychischer Gesundheit, keine Belohnung/Strafe für emotionale Zustände, keine öffentlichen Ranglisten, keine Punktabzüge, keine manipulativen Benachrichtigungen.
- Codes (Klassen-, Schüler-, Eltern-, Aktivierungscodes) zufällig, gehasht gespeichert, ablaufend, rate-limitiert. Klassencode allein gibt keinen Zugriff auf personenbezogene Daten.
- Secrets nur serverseitig (`SUPABASE_SERVICE_ROLE_KEY`, Ablefy, KI). Nie `NEXT_PUBLIC_`.
- Nie behaupten, die App sei durch Technik allein DSGVO-konform.

## Freigegebene Produktentscheidungen
- Schülerzugang: Klassencode + Alias/PIN, Beitritt erst nach Bestätigung durch die Lehrkraft; Einmalcodes zusätzlich.
- Check-ins/Reflexionen nur einzeln teilbar; keine automatische Freigabe an Lehrkräfte.
- Prozentringe nur aus Lernaktivität, nie aus Stimmungswerten.
- Schüler-Tabs: Heute · Programme · Wissen · Fortschritt · Profil.
- Eltern-Verknüpfung: Code nur von der Lehrkraft einer bestätigten Klasse, Einlösen verbindet sofort (einmalig, ≤ 30 Tage, protokolliert); Eltern sehen nie Check-ins/Reflexionen.
- Schüler-PIN genau 6 Ziffern (triviale PINs abgelehnt).
- Klassencode zufällig `XXXX-XXXX` (kein lesbares Muster).
- Kein „Auf diesem Gerät angemeldet bleiben“ (vorerst).
- Onboarding-Teilen nur „Jedes Mal entscheiden“ / „Immer privat“ – kein „Mit meinem Trainer teilen“.

## Programme
School of Joy – Deutsch · School of Joy – English · Mentaler Urlaub · Mentale Fitness für Jugendliche (+ „Resonanz Basics“ nur als unveröffentlichter Entwurf). School of Joy: 13 Module (Vorlage zeigt 12 – offen), alle Inhalte über CMS. Bekannte vorläufige Modultitel: 1 Ankommen, 2 Meine Stärken, 3 Gefühle verstehen, 4 Miteinander wachsen. Fehlende Titel/Inhalte **nicht erfinden** → Platzhalter „[Inhalt folgt]“.

## Entwicklungsregeln
- Keine erfundenen Inhalte, Ablefy-Endpunkte, Zugangsdaten, Logos oder Rechtstexte. Platzhalter kennzeichnen (`[PLATZHALTER]`) und in `PROJECT_STATUS.md` listen.
- Testdaten nur fiktiv und als Demo markiert.
- Jeder Button hat eine echte Funktion. Lade-, Leer-, Fehler- und Erfolgszustände für jede Datenansicht.
- Alle UI-Texte über next-intl (`messages/de.json`, `messages/en.json`), keine hartcodierten Strings.
- WCAG 2.2 AA: Kontraste, Fokus sichtbar, Touch-Ziele ≥ 44 px, Tastaturbedienung, Labels.
- Nach jeder Phase: Tests ausführen, `PROJECT_STATUS.md` aktualisieren, committen.
- Kein produktives Deployment ohne ausdrückliche Freigabe.

## Next.js 16 – Besonderheiten (siehe auch @AGENTS.md)
- Doku zur installierten Version liegt in `node_modules/next/dist/docs/` – vor neuen APIs dort nachlesen.
- Middleware heißt jetzt `src/proxy.ts` (next-intl Locale-Routing).
- `cacheComponents` ist aktiv: `params`, `searchParams`, `cookies()` nur innerhalb von `<Suspense>` lesen (Muster: Seite rendert `<Suspense fallback={<PageSkeleton/>}>` um eine async Inhaltskomponente).
- Locale serverseitig über `next/root-params` (`src/i18n/request.ts`), Root-Layout unter `app/[locale]`.
- Navigationen behalten bis zu 3 Seiten versteckt im DOM (`<Activity>`): beim Abmelden hart navigieren; E2E-Locators mit `.filter({ visible: true })`.
- Theme: eigener `ThemeProvider` + Head-Skript (`theme-script.ts`), kein next-themes (React-19-Skriptwarnung).

## Designsystem-Regeln (Phase 2)
- Details in `DESIGN_SYSTEM.md`. Schrift: Roboto Variable (+ Caveat nur für Workbook-Antworten), lokal gebündelt.
- `text-body` = Farbe, `text-base` = Fließtextgröße. Keine Token-Namen, die zugleich Farbe und Größe sind (Test vorhanden).
- Text auf Gold immer Navy. `--foreground-subtle` nie für Text. Formularrahmen mit `border-border-input` (≥ 3:1).
- Neue Farbpaare in `tests/unit/contrast.test.ts` aufnehmen.

## Daten & Auth (Phase 3)
- Schema nur per Migration (`supabase/migrations/`), danach `npm run db:types`. Jede neue Tabelle: RLS + Policies + pgTAP-Test (Rollen/Mandant/Demo). `anon` erhält nie Tabellenrechte.
- Rechte **immer ausdrücklich** in der Migration (`grant … to authenticated/service_role`): Supabase vergibt für Migrations-Objekte keine automatischen Rechte mehr (die lokale Nachbildung auch nicht). `authenticated` nie `truncate`/`trigger`/`references`/`maintain`. `auth.users.id` hat keinen Standardwert – IDs selbst setzen.
- Interne Tabellen/Hilfsfunktionen ins Schema `private`; `SECURITY DEFINER` immer mit `set search_path = ''` und voll qualifizierten Namen.
- Datenzugriff in Seiten/Actions nur über `src/lib/auth/session.ts` (`appUser`, `requireRole`) und `createSupabaseServerClient` (RLS). `createSupabaseAdminClient` (Service-Rolle) nur für eng begrenzte Server-Abläufe.
- Server Actions: `locale` als Hidden-Feld, Zod-Schema aus `src/lib/validation`, Rückgabe `ActionState`, Fehlertexte als Schlüssel (`validation.*`, `authErrors.*`).
- IDs mit `z.guid()` prüfen, nicht `z.uuid()`: Die festen Demo-/Test-IDs sind für Postgres gültig, aber keine RFC-UUIDs (sonst 404 auf Klassen- und Lektionsseiten).
- Codes nie im Klartext speichern oder erneut anzeigen; Einlöse-Funktionen geben `{ok:false, reason}` zurück statt zu werfen (sonst rollt das Rate-Limit zurück).

## Tests
`npm run lint`, `npm run typecheck`, `npm test` (Vitest), `npm run test:e2e -- --trace off` (Playwright, Viewports iPhone 14 + Desktop), `npm run db:test` (pgTAP in `supabase/tests/database`). Pflicht: Rollen-/Mandantentests für jede neue Tabelle mit personenbezogenen Daten.

## Schulverwaltung & Lizenzen (Phase 4)
- Schulen, Klassen, Lizenzen, Freischaltungen nie direkt per `update`/`insert` ändern – nur über die RPCs (siehe `DATABASE.md`). Neue Schreibwege ebenso als geprüfte Funktion mit Audit.
- Inhaltszugriff ab Phase 5 immer über `private.has_product_access` in den Policies (Lizenzstatus, Klassenfreischaltung und gesperrte Konten sind dort berücksichtigt; Plätze werden beim Hinzufügen erzwungen).
- Schülerlisten für Lehrkräfte zeigen nur Stammdaten, Zugangsstatus und (ab Phase 5) Lernaktivität – nie Check-ins, Reflexionen oder Stimmungen.
- Platzgrenze `RS409`, doppelte Freischaltung `RS410` → `authErrors.seatsExhausted` / `productAlreadyEnabled`.
- Code-Exporte nur im Browser erzeugen (`toCsv` schützt vor Formel-Injektion); Codes nie serverseitig zwischenspeichern.
- Prettier ist Projektstandard: vor dem Commit `npx prettier --check src tests messages`.
- Freigegeben (Phase 4): Lehrkraft-angelegte Schülerkonten sofort aktiv (Vorname/Kürzel empfohlen, PIN setzt das Kind selbst) · Platz = aktive Schüler:in in freigeschalteter, nicht archivierter Klasse · Klasse löschen nur archiviert + Namensbestätigung, Schülerkonten bleiben · Code-CSV nur im Browser, kein Passwortarchiv · Lizenz-Aktivierungscodes nur für Erwachsene, Schullizenzen direkt durch Admin.

## Programme & Lernen (Phase 5)
- Inhaltszugriff nur über `private.can_view_module` / `can_view_content` / `can_learn_content` (Lizenz + Freischaltung). Neue Lerninhalte nie ohne diese Prüfung ausliefern.
- Medien nur über `/api/media/[id]` (Rechteprüfung `content_media` → kurz gültige signierte URL, `no-store`); Speicherpfade nie an den Client.
- Übungsantworten, Notizen, Merkliste: nur Eigentümer:in, auch nicht für Admins; nie in Statistiken. Lehrkräfte sehen nur Modulanzahl + letzte Aktivität.
- Übungsdefinitionen und Antworten über `src/features/programs/definitions.ts` (Zod) prüfen; Freitext nie als HTML rendern.
- Statistik/Ringe nur aus `learning_events`/`user_progress` (`my_learning_stats`). Keine Strafen, Verlustmeldungen oder Vergleiche.
- Seiten unter `(app)` rufen vor Datenabfragen `appUser()` auf (sonst bricht das Prerendering ohne Supabase).
- Fehlende Modultitel/Inhalte als `[PLATZHALTER]`, Demo-Inhalte als `[DEMO]`.
- Freigegeben (Phase 5): monatliche Freischaltung ab erster Klassenfreischaltung bzw. Lizenzbeginn · Lehrkraft-Vorschau aller Module · Wochenziel 5 · „Tage in Resonanz“ ohne Verlustmeldung · Module 5–13 Platzhalter/Entwurf · Zuordnen per Auswahlliste · Lehrkräfte nur Modulanzahl + letzte Aktivität · Eltern-Materialien bis Phase 8 nur für Inhaltsverwaltung · Demo-Medien erzeugt.

## Persönliche Entwicklung (Phase 6)
- Check-ins, Reflexionsbuch, Ziele, Stärken: nur Eigentümer:in (RLS). Nie Policies für Lehrkräfte/Eltern/Admins ergänzen; Lehrkräfte nur über `open_shared_entry` (protokolliert).
- Freitexte immer über `encryptPrivate`/`decryptOptional` (`src/lib/crypto/private-content.ts`) mit passendem Feld; Spalten `*_enc` nehmen nur Chiffrat an.
- Inhalte für Lehrkräfte nie beim Rendern laden, sondern per ausdrücklicher Aktion (Vorabladen würde Abrufe protokollieren).
- Punkte/Abzeichen nur aus `learning_events` und `goal_events`; nie aus Check-ins, Reflexionen oder Stimmungswerten; nie Abzüge.
- Check-in-Werte nie deuten, bewerten oder einfärben („gut/schlecht“); Hilfe-Hinweis allgemein, Hilfsnummern erst nach Bestätigung.
- Freigegeben (Phase 6): Freitexte verschlüsselt · Teilen mit einer ausgewählten Lehrkraft · Hilfe-Hinweis allgemein + Platzhalter · Punkte nur für Lernen und erreichte Ziele.
- Freigegeben (Phase 6, nachträglich): bis 10 Check-ins/Tag, bearbeit-/löschbar · Lehrkraft sieht aktuelle Fassung mit „Geändert“ · Stärken/Interessen frei · Punkte 10/25/20, beschreibende Abzeichen · Zertifikate mit CMS.

## Community & Nachrichten (Phase 7)
- Beiträge/Kommentare nur über RPCs lesen und schreiben (`group_feed`, `create_post` …); nie `select` auf `community_posts` freigeben – sonst werden anonyme Autor:innen sichtbar.
- Neue Community-Schreibwege prüfen: Regelzustimmung (`RS428`), Einschränkung (`RS423`), Rate-Limit, Schulschalter, Demo-Trennung.
- Keine privaten 1:1 Erwachsene–Kind; Schüler-1:1 nur in derselben Klasse. Blockieren nie auf anonyme Inhalte anwenden.
- Moderation ohne pauschalen Lesezugriff; Aufdecken nur `reveal_author` (global, Meldung, Begründung, Protokoll, Hinweis).
- Nur Text bis Phase 9; Inhalte nie als HTML rendern. Keine automatischen Sanktionen.
- Freigegeben (Phase 7): schulübergreifend vorab moderiert · Pseudonym + Moderation · keine 1:1 Erwachsene–Kind · Text zuerst, Projektbereich direkt danach.
- Freigegeben (Phase 7, nachträglich): Meldungen zu Schüler-1:1 nur globale Moderation · Meldende unsichtbar · max. 3 angeheftet · Einschränkung 1–30 Tage (global/Klassenlehrkraft), keine Automatik · eigene Gruppen nur durch Lehrkräfte, eigene Schule · schulübergreifende Erwachsenenräume · erneute Zustimmung bei neuer Regelversion.

## Projekte (Phase 7a)
- Projekttabellen nie direkt freigeben; Zugriff nur über RPCs mit `private.project_role` (Mitglied + aktive Schulzugehörigkeit + aktives Konto).
- Mitglieder nur aus der eigenen Schule der handelnden Lehrkraft; schulübergreifend nur über `decide_project_partnership` (Zustimmung beider Schulen), nie Demo mit echt.
- Freigegebene Ergebnisse ohne Personennamen; Bearbeitung durch Lernende nimmt die Freigabe zurück.
- Punkte nur aus `project_events` (Aufgabe 10, Projektabschluss 20), nie Abzüge; keine Noten/Ranglisten in Projekten.
- Material nur Text/https-Links bis zur Medienprüfung (Phase 9).
- Freigegeben (Phase 7a): Lehrkräfte legen an + Ideen von Schüler:innen · schulübergreifend mit Zustimmung beider Schulen · Ergebnisse stufenweise mit Freigabe · Punkte nur für erledigte Aufgaben.
- Freigegeben (Phase 7a, nachträglich): Material nur Text/Links · freigegebene Ergebnisse ohne Namen · Bearbeitung nimmt Freigabe zurück · Aufgabenpunkte an Zuständige · Rechteverteilung Lernende/Lehrkräfte/Trägerschule · Zugriff endet mit Schulwechsel/Partnerende · Einschränkung gilt auch in Projekten · Ideen mit Anzeigename · Demo nur mit Demo · Grenzen laut PROJECT_STATUS.

## Eltern & Private (Phase 8)
- Eltern nie Rohdaten freigeben (`user_progress`, `learning_events`, Antworten): nur über `my_children`/`child_progress`/`parent_materials` mit `private.assert_parent_of` (Verknüpfung + Rolle + aktive Konten + Demo-Trennung).
- Eltern-Materialien nur über `can_view_content` (Modul für ein verknüpftes Kind verfügbar); eigene Leseansicht `/family/materials/[id]` ohne Fortschritt.
- Keine Uhrzeiten, Antworten, Punkte oder Vergleiche in der Elternansicht. Was Eltern sehen, muss in der Transparenzliste des Kindes (`family.transparency`) stehen – Änderungen dort mitpflegen.
- Impulse nur aus `family_impulses`; ohne Inhalt Platzhalter, nie eigene Texte.
- Private Teilnehmer:innen: keine Community/Nachrichten/Projekte (`COMMUNITY_ROLES`, `PROJECT_ROLES` in `nav-config.ts`).
- Freigegeben (Phase 8): Lernfortschritt + Transparenz · Materialien nur aus Programmen des Kindes · Impuls als CMS-Feld + Platzhalter · Private vorerst ohne Community.
- Freigegeben (Phase 8, nachträglich): Wochenwerte nur Erstabschluss, ≤ 52 Wochen · Module mit Datum ohne Uhrzeit · Eltern sehen Klasse/Schule, keine Personen · Kinder lösen Verbindung nicht selbst · Lehrkräfte ohne Eltern-Materialien · Impulse wöchentlich, Pflege per RPC bis CMS · keine Projekte für Eltern/Private.

## Administration (Phase 9)
- CMS nur über `cms_*`-RPCs (Fassung + Audit); neue Inhaltsfelder dort und in `src/features/cms/schemas.ts` ergänzen. Veröffentlichen nur mit `content.publish`.
- Formatierte Texte nur über `RichText` (`src/lib/rich-text/parse.ts`) darstellen – nie `dangerouslySetInnerHTML`; Links nur https, Bilder nur `media:<uuid>` über `/api/files?type=image&content=`.
- Medien-/Anhang-Uploads: erst DB-Prüfung (`cms_create_media` bzw. `create_support_attachment`), dann signierte Upload-URL, dann Speicherprüfung + „ready“. Grenzen in `MEDIA_LIMITS` und `private.media_limits` gleich halten. Pfade nie an den Client.
- Support sieht nur Stammdaten/Rollen/Lizenzen/Anfragen; keine Policies oder RPCs ergänzen, die Support/Admins private Inhalte zeigen. Keine „Als Benutzer anmelden“-Funktion.
- Admin-Seiten prüfen das konkrete Recht (`getMyPermissions`) und zeigen sonst `NoPermission`; Hilfe-Texte (`help.faq`) nur Bedienung, keine Methodeninhalte.
- Freigegeben (Phase 9): Supabase Storage privat/EU ohne Umwandlung (Video ≤ 2 GB) · einfache Formatierung ohne HTML · Support minimal ohne Übernahme, Anhänge nur Erwachsene (Bild/PDF ≤ 5 MB) · Umfragen/Kalender als Phase 9a.
- Freigegeben (Phase 9, nachträglich): Löschen nur Entwürfe ohne Lernspuren, sonst Archiv; 50 Fassungen · neues Programm legt unveröffentlichtes Produkt an · Übungsart fest ab erster Antwort · Upload in einem Stück, Dauer im Browser · Support: Datenschutz hohe Priorität, 5/h, ≤ 10 offen, Anhänge 90 Tage · E-Mail-Suche nur exakt/Erwachsene, kein Selbstsperren · Einstellungen nur Wochenziel/Punkte · Hilfe nur Bedienung · Programmvorschau nur veröffentlicht.

## Umfragen, Feedback, Kalender (Phase 9a)
- Umfrage-, Feedback- und Veranstaltungstabellen nie direkt freigeben; Zugriff nur über RPCs mit `private.in_audience` (Zielgruppe) bzw. `can_manage_survey`/`can_manage_event`.
- Schüler:innen nur in anonymen Umfragen; anonyme Antworten nie mit Person oder Datum speichern; Ergebnisse nur über `survey_results` (5/10-Grenzen) – nie eigene Auswertungen an den Grenzen vorbei.
- Feedback ohne Personenbezug (nur Rolle); keine Antwortfunktion.
- Meeting-Links nur https und nur für Angemeldete/Verwaltende; Teilnehmendenlisten nur für Verwaltende; Kalenderdateien ohne Teilnehmende.
- Freigegeben (Phase 9a): Umfragen Admins + Lehrkräfte (eigene Klassen), Kinder nur anonym · Ergebnisse ab 5, Freitext ab 10, CSV anonym nur Zusammenfassung · Veranstaltungen Admins + Lehrkräfte, Links nur https für Angemeldete · Feedback ohne Namen.
- Freigegeben (Phase 9a, nachträglich): Runden je Kalenderwoche/-monat · Fragen/Zielgruppe/Anonymität fest ab erster Antwort, Löschen entfernt Antworten · content_manager/super_admin global, school_admin eigene Schule · Termine ≤ 14 Tage, mit Anmeldungen nur absagen · Eltern nur über aktives Kind · Erinnerungen nur in der App bis Phase 10 · nur .ics-Download, kein Abo · Feedback nur Datum, 10/h · Rate-Limits laut PROJECT_STATUS · namentlicher Export mit Name/Datum, protokolliert.

## Integrationen (Phase 10)
- Hinweise nur über `private.notify_user` erzeugen (Einstellungen, `dedupe_key`, Warteschlange); Parameter nur öffentliche Titel/Zahlen – nie Nachrichteninhalte, Check-ins, Reflexionen, Namen anderer. Neue Arten in `NOTIFICATION_KINDS` (`src/features/notifications/format.ts`) und `notifications.kind.*` in beiden Sprachen ergänzen.
- E-Mail/Push nur über `private.can_receive_external` (bestätigt, erwachsen, nicht Demo, aktiv); Push-Nutzlast ohne Inhalt; E-Mails nur Text. Ohne Konfiguration nichts senden, keine Fehler für Nutzer:innen.
- Versand/Zeitpläne/Kaufeingang nur mit Service-Rolle über `/api/cron/*` (`CRON_SECRET`) bzw. Adapter. Keine Massenhinweise für globale Bereiche.
- Kauf-Anbieter nur als `PurchaseAdapter` mit dokumentierter Signaturprüfung; **keine Ablefy-Endpunkte ohne offizielle Doku**. Testmodus nur per Env + fiktive Adressen.
- KI nur über `getAiProvider()`; ohne Anbieter Funktion ausblenden. Nie Check-ins, Reflexionen, Profildaten oder Texte von Schüler:innen/Demo an Anbieter; Schüler:innen-Chat erst nach erneuter Freigabe. KI-Moderation nur Hinweis für Menschen, nie automatische Sanktion. Systemprompt-Regeln in `src/lib/ai/safety.ts` nicht abschwächen.
- Push läuft über den gemeinsamen Service Worker `public/sw.js` (Phase 12); dessen Cache darf keine `/api`, Benachrichtigungen oder Seiten speichern.
- Freigegeben (Phase 10): Ablefy neutral + manuell · E-Mail SMTP neutral, nur Erwachsene nach Opt-in · Push optional ohne Inhalt · KI vorbereitet und aus.

## QA (Phase 11)
- Seiten mit Datenabfragen rendern ihren Inhalt in einer eigenen `<Suspense fallback={<PageSkeleton/>}>` (sonst blockiert „uncached data“ die Navigation). `getCurrentUser` und `createSupabaseServerClient` rufen `connection()` auf – nicht entfernen.
- Diagramme in `aria-hidden`-Hüllen mit `accessibilityLayer={false}` (Recharts); Daten zusätzlich als Tabelle.
- Lokaler QA-Stack (`scripts/local-stack/`, `npm run test:stack`) nur für Tests/Entwicklung, nie in Produktion; Testkonten nur `@qa.reso.invalid` mit `[TEST]`. Details: `TESTING.md`.
- Neue Rollen-Startseiten in `tests/stack/walkthrough.spec.ts`, neue Datenschutzabläufe in `tests/stack/flows.spec.ts` ergänzen.
- Freigegeben (Phase 10, nachträglich): alle 14 Entscheidungen laut PROJECT_STATUS. Einsatz nur unternehmensintern, keine öffentliche Veröffentlichung (Sicherheitsregeln gelten unverändert).
- Freigegeben (Phase 11, nachträglich): QA-Stack nur für Tests · QA-Konten `qa.reso.invalid` · Begrüßung nach Tageszeit · Navy-Segmentreiter · „Meine Programme“ im Profil.

## PWA & Produktion (Phase 12)
- Service Worker `public/sw.js` speichert **nur** `/_next/static/`, `/icons/` und `offline.html`. Nie Seiten (HTML), RSC-/Datenabrufe, `/api`, Medien, Dateien, Benachrichtigungen. Änderungen an der Cache-Regel nur mit Freigabe und Test in `tests/pwa/`; bei jeder Änderung `VERSION` erhöhen.
- Registrierung nur im Produktions-Build; neue Fassungen erst nach „Aktualisieren“ aktivieren (kein automatisches Neuladen).
- Offline-Lerninhalte sind nicht freigegeben – nicht ohne ausdrückliche Freigabe einbauen.
- Interne App: `noindex` (Metadaten, Header, `robots.ts`) beibehalten.
- Neue Umgebungsvariablen in `.env.example` **und** `scripts/check-env.mjs` aufnehmen; Geheimnisse nie `NEXT_PUBLIC_`, nie Build-Argument im `Dockerfile`.
- Deployment, Backup, Wiederherstellung: `DEPLOYMENT.md`; Datenschutz-Angaben: `PRIVACY.md` (bei neuen Datenarten/Fristen mitpflegen); Kauf-Anbindung: `ABLEFY_INTEGRATION.md`.
- Tests zusätzlich: `npm run test:pwa -- --trace off`, `npm run test:stack -- --trace off`.

## Demo-Zugang (`/demo`)
- Nur aktiv mit `DEMO_ACCESS_ENABLED=true`; Beispieldaten in `supabase/demo.sql` (wiederholbar, nach `seed.sql`).
- Schaukonten (`private.demo_showcase`) werden von allen Besucher:innen gemeinsam genutzt und sind **nur lesend**: Trigger `aa_block_showcase_writes` auf allen Tabellen, Fehlercode `RS451` → `demoReadOnly`.
- **Jede Migration mit neuen Tabellen endet mit `select private.protect_from_showcase();`** (Test `150-demo-access.sql`).
- Server-Abläufe mit Service-Rolle umgehen den Trigger: dort zuerst eine RPC als angemeldete Person ausführen oder `user.isShowcase` prüfen.
