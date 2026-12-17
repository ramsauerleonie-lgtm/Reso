# SECURITY – RESO | Resonanz Valley

Stand: Phase 3 (2026-12-13). Dieses Dokument beschreibt die technischen Schutzmaßnahmen. Es ist **keine** rechtliche Bewertung. Technik allein macht die App nicht DSGVO-konform; organisatorische Maßnahmen, Rechtstexte, Auftragsverarbeitungsverträge und eine Datenschutz-Folgenabschätzung sind gesondert nötig (siehe `PRIVACY.md`, folgt).

## Schichten

1. **Proxy** (`src/proxy.ts`): Locale-Routing, Auffrischung der Supabase-Sitzung, optimistische Weiterleitung geschützter Bereiche ohne Sitzung. Keine Autorisierungsentscheidung.
2. **Server (Data Access Layer)** (`src/lib/auth/session.ts`): `getCurrentUser()` prüft das JWT mit `getClaims()` und lädt Profil und Rollen unter RLS. Bereichsschutz mit `requireUser`/`requireRole` in Layouts und erneut in jeder Server Action.
3. **Datenbank**: RLS auf jeder Tabelle, Spaltenrechte, geprüfte `SECURITY DEFINER`-Funktionen, Audit-Log (siehe `DATABASE.md`).

Jede Mutation: Zod-Validierung (`src/lib/validation/`) → serverseitige Berechtigungsprüfung → RLS/RPC-Prüfung in der Datenbank.

## Geheimnisse

| Variable | Wo | Zweck |
|---|---|---|
| `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY` | Browser + Server | öffentlich; Schutz durch RLS |
| `SUPABASE_SERVICE_ROLE_KEY` | nur Server (`src/lib/supabase/admin.ts`, `server-only`) | Schülerkonten anlegen, Codes prüfen, Rate-Limits |
| `APP_SECRET` | nur Server | signiert Beitritts-Tokens, pseudonymisiert IP-Adressen |
| `STUDENT_PASSWORD_PEPPER` | nur Server | Ableitung der Schüler-Passwörter; **nicht rotieren** |
| Code-Pepper | nur Datenbank (`private.app_secrets`) | HMAC der Zugangscodes |

Keine dieser Variablen trägt das Präfix `NEXT_PUBLIC_`, außer den beiden öffentlichen. Keine Zugangsdaten im Repository; `.env.example` enthält nur leere Platzhalter.

## Authentifizierung

**Erwachsene** (Lehrkräfte, Eltern, Privatpersonen): E-Mail + Passwort über Supabase Auth.
- Mindestens 10 Zeichen mit Buchstaben und Ziffern (Server und `supabase/config.jsonc`), E-Mail-Bestätigung Pflicht, sichere Passwortänderung.
- Registrierung legt nur `parent` oder `private_participant` an. Die Lehrkraft-Rolle gibt es nur per Einladungscode (`/activate`).
- Antworten verraten nicht, ob eine E-Mail-Adresse existiert (Registrierung, Passwort vergessen).
- Rate-Limits: Anmeldung 30/15 min je Client und 10/15 min je E-Mail; Registrierung 5/h je Client; Passwort-Reset 10/h je Client und 3/h je E-Mail.
- E-Mail-Links nur über `NEXT_PUBLIC_SITE_URL` (nie Host-Header); Weiterleitungsziele nur app-intern (`safeNextPath`).

**Schüler:innen** (freigegebene Entscheidung): Klassencode → Bestätigung → Profil (Alias, Benutzername, 6-stellige PIN) → Beitritt bleibt `pending`, bis die Lehrkraft bestätigt.
- Konto ohne echte E-Mail (`benutzername@students.reso.invalid`), angelegt serverseitig mit der Service-Rolle.
- Das Supabase-Passwort ist `HMAC(STUDENT_PASSWORD_PEPPER, konto-id:pin)`. Die PIN kann deshalb nicht direkt gegen Supabase Auth durchprobiert werden; jeder Versuch läuft über unseren Server.
- Sperre: 5 Versuche je Benutzername und 30 je Client in 15 Minuten. Triviale PINs (`123456`, `111111` …) werden abgelehnt.
- PIN vergessen: Einmalcode der Lehrkraft (10 Zeichen, 72 h, einmalig) + neue PIN.
- **Von Lehrkräften angelegte Konten (Phase 4):** Der Server legt das Konto mit zufälligem Passwort an (`app_metadata.created_by`), die Lehrkraft schreibt es innerhalb einer Stunde in ihre Klasse ein, danach wird ein Einmalcode ausgegeben. Die PIN legt nur die Schüler:in selbst fest. Die Lehrkraft kennt die PIN nie.
- **Zugang sperren:** `set_student_access` setzt `access_disabled_at`, widerruft offene Codes und sperrt das Auth-Konto (Ban). Gesperrte Konten können sich nicht anmelden, keinen Code einlösen und haben keinen Inhaltszugriff.
- Abweichung von der Vorlage: Die Vorlage nennt „4–6 Ziffern“; umgesetzt sind genau 6 Ziffern (Sicherheit).

## Zugangscodes

| Code | Länge (Zeichen) | Gültigkeit | Nutzungen | Erstellt von |
|---|---|---|---|---|
| Klassencode | 8 (40 Bit) | 1–720 h, Standard 7 Tage | bis 100 (Standard 40) | Klassenlehrkraft; pro Klasse nur einer aktiv |
| Schüler-Einmalcode | 10 (50 Bit) | bis 7 Tage | 1 | Lehrkraft einer aktiven Klasse |
| Eltern-Code | 10 (50 Bit) | bis 30 Tage | 1 | Lehrkraft einer aktiven Klasse |
| Einladung | 12 (60 Bit) | bis 30 Tage | 1 (Admin-Rollen) bzw. bis 50 | Schul-Admin (Lehrkräfte) / Super-Admin |
| Lizenz-Aktivierung | 16 (80 Bit) | bis 365 Tage | 1 | `licenses.manage` |

- Erzeugt mit `gen_random_bytes` aus einem 32-Zeichen-Alphabet ohne verwechselbare Zeichen.
- Gespeichert nur als HMAC-SHA-256 mit Pepper. Der Klartext wird einmal angezeigt und ist danach nicht mehr abrufbar.
- Einlösen ist rate-limitiert; ungültige, abgelaufene, widerrufene und verbrauchte Codes erhalten dieselbe Antwort.
- Ein Klassencode liefert nur Klassen- und Schulnamen und erlaubt nur eine Beitrittsanfrage. **Er gibt keinen Zugriff auf Daten von Schüler:innen.**
- Der Beitritt läuft über ein signiertes, 30 Minuten gültiges, `httpOnly`-Cookie; gefälschte Cookies werden verworfen (E2E-Test).

## Schulverwaltung und Lizenzen (Phase 4)

- Schulen, Klassen, Lizenzen und Freischaltungen sind nicht direkt beschreibbar; jede Änderung läuft über eine Funktion mit Rechteprüfung und Audit-Eintrag.
- Lehrkräfte sehen in Listen nur Stammdaten und Zugangsstatus ihrer Klassen – keine Check-ins, Reflexionen, Stimmungen oder Inhalte.
- Platzgrenzen werden in der Datenbank erzwungen (`RS409`), nicht nur in der Oberfläche.
- Abgelaufene Lizenzen sperren Inhalte, löschen aber keine Konten.
- Import: Die Datei wird nur im Browser gelesen; an den Server gehen nur bestätigte Zeilen (max. 200). Das Importprotokoll enthält keine Namen.
- CSV-Exporte von Codes entstehen nur im Browser; Zellen, die mit `= + - @` beginnen, werden entschärft (Formel-Injektion).
- Rate-Limits: Anlegen 600 Konten/h, Importe 20/h je Lehrkraft, Lizenzcodes einlösen 5/h je Konto.
- Klassen löschen nur nach Archivierung und Eingabe des Klassennamens (zusätzlicher Bestätigungsdialog).

## Programme, Medien und Lernantworten (Phase 5)

- Inhaltszugriff wird in den Policies entschieden (`private.can_view_*`, `has_product_access`, Freischaltregel) – die Oberfläche zeigt nur an.
- Medien liegen im **privaten** Bucket `program-media`. `/api/media/[id]` prüft Sitzung und Recht über `content_media` (RLS-Kontext der Person), erst dann erzeugt der Server mit der Service-Rolle eine signierte URL (Video/Audio 3 h, Untertitel 1 h, PDF 10 min) und leitet mit `Cache-Control: private, no-store` weiter. Speicherpfade gelangen nie in den Browser; signierte URLs sind zeitlich begrenzt, aber innerhalb der Gültigkeit weitergebbar (bekannte Grenze, kein DRM).
- Übungsantworten, Reflexionen in Übungen und Modulnotizen sind nur für die Eigentümer:in lesbar – nicht für Lehrkräfte, Eltern, Support oder Super-Admins (pgTAP-geprüft). Sie fließen nicht in Statistiken; Lehrkräfte sehen nur Modulanzahl und Datum der letzten Aktivität.
- Antworten werden in der App mit Zod gegen die Übungsdefinition geprüft und in der Datenbank auf Typ und Größe begrenzt. Freitext wird nie als HTML gerendert.
- Kein Offline-Cache für Medien, Antworten oder Notizen (PWA-Strategie folgt in Phase 12).

## Persönliche Entwicklung (Phase 6)

- Check-ins, Reflexionsbuch, Ziele, Stärken: RLS nur für die Eigentümer:in. Es gibt bewusst keine Policy für Lehrkräfte, Eltern, Support oder Administration (pgTAP-geprüft, auch für `super_admin`).
- Freitexte werden im Next.js-Server mit AES-256-GCM verschlüsselt (`src/lib/crypto/private-content.ts`). Associated Data bindet jedes Chiffrat an Person und Feld; Manipulation wird erkannt. Schlüsselring `PRIVATE_CONTENT_KEYS` (erster verschlüsselt, alle entschlüsseln). Schutzziel: direkte Datenbankzugriffe, Exporte und Backups enthalten keine lesbaren Texte. Der Server selbst kann entschlüsseln – das ist kein Ende-zu-Ende-Schutz.
- Ohne Schlüssel sind Textfelder deaktiviert; Klartext wird nie gespeichert (DB-Prüfung).
- Teilen: nur einzelne Einträge, nur an eine Lehrkraft einer aktiven Klasse, nur bei „Jedes Mal entscheiden“; jederzeit widerrufbar. Lehrkräfte öffnen Inhalte nur per ausdrücklicher Aktion; jeder Abruf wird protokolliert und der Schüler:in angezeigt.
- Keine automatische Auswertung von Texten, keine Diagnosen, keine Punkte für Check-ins/Reflexionen, keine Übermittlung an KI-Dienste.

## Community und Nachrichten (Phase 7)

- Alle Community-Tabellen mit RLS; direkte Schreibrechte gibt es nicht, nur geprüfte `SECURITY DEFINER`-Funktionen (Zugriff, Regeln, Einschränkung, Rate-Limit, Schulschalter). Beiträge werden nur über Funktionen gelesen, damit Autor:innen anonymer Beiträge nie an den Client gelangen.
- Nur Text; Inhalte werden nie als HTML gerendert. Bilder/Anhänge erst mit Medienprüfung (Phase 9).
- Aufdecken anonymer Autor:innen: nur globale Moderation, nur zu einer offenen Meldung, Begründung ≥ 10 Zeichen, Protokoll + Hinweis an die Person. Rechtsgrundlage muss die Schule/der DSB bestätigen.
- Moderation hat keinen pauschalen Lesezugriff: Lehrkräfte moderieren nur ihre Klassen-/Schulräume, globale Moderation nur globale Räume und gemeldete Inhalte. Private Nachrichten sieht die Moderation nur bei einer Meldung.
- Keine privaten 1:1-Unterhaltungen zwischen Erwachsenen und Minderjährigen; Schüler-1:1 nur in derselben Klasse; Demo-Konten erreichen nur Demo-Konten.
- Realtime: Publikation `messages`, Auslieferung durch RLS (`can_read_conversation`, nur sichtbare Nachrichten).
- Blockieren wirkt nur auf namentliche Inhalte, damit anonyme Beiträge nicht über Blockierungen zuordenbar werden.

## Projekte (Phase 7a)

- Projekttabellen ohne direkte Rechte (RLS an, keine Policies für `authenticated`); Lesen/Schreiben nur über `SECURITY DEFINER`-Funktionen, die `private.project_role` prüfen (Mitgliedschaft + weiterhin aktive Zugehörigkeit zur Schule + Konto nicht gesperrt).
- Kandidat:innen für Mitgliedschaften nur aus der eigenen Schule (eigene Klassen, Lehrkräfte derselben Schule). Partner-Lehrkräfte verwalten nur Mitglieder ihrer Schule.
- Schulübergreifend erst nach Zustimmung der Schuladministration beider Schulen (`schools.manage` je Schule, protokolliert); Demo und echte Schulen nie gemischt. Teilnehmende sehen nur Anzeigename und Schule; Beiträge von Schüler:innen sind dort vorab moderiert; keine Nachrichtenwege zwischen Schulen.
- Freigegebene Ergebnisse (`result_detail`, `shared_results`) enthalten keine Personennamen; Freigabe nur für fertige Ergebnisse durch Projektlehrkräfte (protokolliert).
- Links nur `https://` (DB-Prüfung + Zod), Ausgabe mit `rel="noopener noreferrer nofollow"`; alle Texte ohne HTML-Interpretation.

## Eltern und private Teilnehmer:innen (Phase 8)

- Eltern lesen keine Lern-Rohdaten (`user_progress`, `learning_events`, `exercise_responses` bleiben Eigentümer-RLS). Sie erhalten nur aggregierte Werte über `my_children`/`child_progress` (Programme, abgeschlossene Module mit Datum, Anzahl erstmals abgeschlossener Lerneinheiten je Woche) – ohne Uhrzeiten, Antworten, Punkte, Check-ins, Reflexionen oder Nachrichten.
- Jede Elternfunktion prüft `private.assert_parent_of`: aktive Verknüpfung + Rolle `parent` + beide Konten aktiv + gleicher Demo-Status (auch bei fehlerhaftem Altbestand).
- Eltern-Materialien (`audience = 'parent'`) über `private.can_view_content` nur, wenn das Modul für ein verknüpftes Kind verfügbar ist (gleiche Lizenz-/Freischaltlogik); Medien weiterhin nur über `/api/media` mit kurz gültigen signierten URLs.
- Transparenz: Kinder sehen über `my_parent_viewers`, welche Elternkonten verbunden sind und was diese sehen.
- Impulse: nur veröffentlichte lesbar; Schreiben nur mit `content.manage` per RPC (Audit).
- Private Teilnehmer:innen: Community, Nachrichten und Projekte serverseitig gesperrt (Bereichsschutz) und ausgeblendet; die Datenbank gibt ihnen ohnehin keine Gruppen oder Kontakte.

## Administration, CMS und Support (Phase 9)

- CMS-Schreibwege nur über RPCs mit `private.assert_editor` (`content.manage`, Veröffentlichen `content.publish`), jede Änderung mit Fassung und Audit.
- Formatierte Texte werden nie als HTML gerendert; Links nur https (`rel="noopener noreferrer nofollow"`), Bilder nur als Verweis auf eigene Medien (`media:<uuid>`) und nur ausgeliefert, wenn der Inhalt für die Person sichtbar ist.
- Medien: Typ- und Größenprüfung im Browser, in Zod und verbindlich in der Datenbank sowie per Bucket-Grenzen (Video ≤ 2 GB, Audio ≤ 500 MB, PDF ≤ 100 MB, Bild ≤ 10 MB, Untertitel ≤ 1 MB). Upload nur über signierte Upload-URLs nach DB-Prüfung; „fertig“ erst, wenn die Datei im Speicher liegt. Pfade nie an den Client.
- Support: Zugriff nur für anfragende Person und `support.manage`; interne Notizen nur Support; der Support sieht Stammdaten, Rollen, Lizenzen und Anfragen – nie Check-ins, Reflexionen, Antworten oder private Nachrichten. Keine Anmeldung als andere Person. Anhänge nur Erwachsene, Download über kurzlebige URL, Löschfrist 90 Tage nach Abschluss.
- Benutzerverwaltung: E-Mail-Adressen nur bei Erwachsenen und nur als exakte Suche; Rollen und Sperre nie für das eigene Konto; Sperre nur mit Begründung im Audit; Schülerkonten erhalten keine weiteren Rollen; Demo-Konten keine Verwaltungsrollen.
- Einstellungen nur für freigegebene Schlüssel mit Wertprüfung; Punkte nie negativ.

## Umfragen, Feedback und Kalender (Phase 9a)

- Zielgruppenprüfung serverseitig (`private.in_audience`): Bereich, Rolle, aktive Klassen-/Schulzugehörigkeit bzw. aktives verknüpftes Kind, aktives Konto, Demo-Trennung.
- Schüler:innen nur in anonymen Umfragen (CHECK + RPC). Anonyme Antworten ohne Person und Datum; die Teilnahme wird getrennt und ohne Zeitstempel vermerkt. Ergebnisse erst ab 5 Antworten, Freitext erst ab 10 und gemischt; Rohdaten-Export nur bei namentlichen Umfragen (nur Erwachsene), protokolliert. Kleine Gruppen bleiben ein Restrisiko (Kontextwissen).
- Feedback speichert keine Person, nur die Rolle; kein Antwortkanal.
- Meeting-Links nur https, nur für Angemeldete/Verwaltende (bzw. bei Terminen ohne Anmeldung für die Zielgruppe). Teilnehmendenlisten nur für Verwaltende. `.ics`-Dateien nur mit Sitzung, ohne Teilnehmende, `no-store`; kein Abo-Link.
- Rate-Limits für Anlegen, Antworten, Anmelden und Feedback.

## Benachrichtigungen, Kauf-Schnittstelle und KI (Phase 10)

- Hinweise nur für Eigentümer:in (RPCs); Texte enthalten nie Nachrichteninhalte, Check-ins, Reflexionen oder Namen anderer Personen; Links nur intern.
- E-Mail und Push nur für bestätigte Erwachsenenkonten außerhalb der Demo, nur nach Opt-in je Bereich; die Berechtigung wird beim Einreihen **und** beim Versand geprüft. Push-Nutzlast ohne Inhalt; E-Mails als reiner Text mit Abbestellhinweis.
- Versand, Zeitpläne und Kaufeingang nur mit Service-Rolle; `/api/cron/*` nur mit `Authorization: Bearer CRON_SECRET` (Hash + `timingSafeEqual`), sonst 401 (vor jeder weiteren Prüfung).
- Kaufeingang idempotent (Anbieter + externe ID), unbekannte Produkte als Fehler sichtbar, Zuordnung nur zu bestätigten Erwachsenenkonten, Käufer-E-Mail nach Zuordnung gelöscht, Protokoll maskiert. Ablefy-Webhook bleibt gesperrt (501), bis Signaturverfahren und Ereignisse offiziell dokumentiert sind. Testmodus nur per Umgebungsvariable und nur mit fiktiven Adressen (`@example.com/.org/.net`, `.test`, `.invalid`).
- KI standardmäßig aus; aktiv nur mit Server-Schlüssel **und** Admin-Schalter; Schüler:innen-Rolle in der Datenbank abgelehnt. Der Assistent erhält nur, was die Person in den Chat schreibt; Check-ins, Reflexionen und Profildaten werden nicht übergeben, Gespräche nicht gespeichert. KI-Moderation sendet nur Texte Erwachsener außerhalb der Demo, ohne Namen; Ergebnis ist nur ein Hinweis für Menschen, keine automatische Sanktion.
- Push-Service-Worker ohne `fetch`-Handler und ohne Cache, selbst `no-store`.

## PWA und Produktion (Phase 12)
- Service Worker speichert nur öffentliche, unveränderliche Programmdateien (`/_next/static/`), Icons und die Offline-Seite; nie Seiten, Daten, `/api`, Medien, Dateien oder Benachrichtigungen. Automatisiert geprüft im Produktions-Build (`npm run test:pwa`). Service Worker und Offline-Seite werden nie per HTTP zwischengespeichert (`no-store`, `updateViaCache: none`).
- Neue Fassungen aktivieren sich erst nach Bestätigung; alte Zwischenspeicher werden beim Versionswechsel gelöscht.
- Header: `Content-Security-Policy` (`frame-ancestors 'none'; base-uri 'self'; form-action 'self'; object-src 'none'`), `Strict-Transport-Security` (2 Jahre, Subdomains), `Cross-Origin-Opener-Policy: same-origin`, `X-Robots-Tag: noindex, nofollow`, dazu die bisherigen (`nosniff`, `X-Frame-Options: DENY`, Referrer-/Permissions-Policy).
- `npm run check:env` verhindert typische Fehlkonfigurationen (fehlende/kurze/doppelte Geheimnisse, Testwerte, http, Testmodus, Geheimnisse mit `NEXT_PUBLIC_`) und gibt keine Werte aus.
- Container ohne Root-Rechte; Geheimnisse nur zur Laufzeit, nie im Image. Hinter eigenem Proxy muss `X-Forwarded-For` vom Proxy gesetzt werden (Rate-Limits).

## Rollen und Rechte

- Rollen stehen nur in `user_roles`. Angemeldete Konten haben keine Schreibrechte darauf.
- Niemand kann die eigenen Rollen ändern, auch Admins nicht.
- Support (`support`) sieht nur Stammdaten. Private Inhalte (ab Phase 5: Check-ins, Reflexionen, Tagebuch) werden in eigenen Tabellen ausschließlich für die Eigentümer:in freigegeben; Admin-Berechtigungen geben keinen Zugriff darauf.
- Schulbezogene Admin-Rollen wirken nur für ihre Schule.

## Demo-Trennung

- Demo-Konten und Demo-Schulen sind per Trigger strikt getrennt (keine Mitgliedschaft, Eltern-Verknüpfung oder Einladung über die Grenze hinweg).
- Demo-Konten erhalten keine Admin-Rollen.
- Demo-Zugang (`/demo`): nur mit `DEMO_ACCESS_ENABLED=true`; Anmeldung über ein serverseitig erzeugtes, sofort eingelöstes Einmal-Token, Rate-Limit je IP. Schaukonten können nichts schreiben (Trigger auf allen Tabellen, `RS451`), nur Demo-Konten ohne Verwaltungsrolle sind zulässig.

## Weitere Maßnahmen

- Sicherheits-Header: `X-Content-Type-Options: nosniff`, `X-Frame-Options: DENY`, `Referrer-Policy: strict-origin-when-cross-origin`, `Permissions-Policy` (Kamera nur eigene Herkunft, kein Mikrofon, keine Ortung), kein `X-Powered-By`.
- Sitzungen in `httpOnly`-Cookies (`@supabase/ssr`), nicht im `localStorage`.
- Abmelden navigiert hart, damit im Hintergrund gehaltene Seiten (`<Activity>`) mit persönlichen Daten verworfen werden.
- IP-Adressen werden nicht gespeichert; Rate-Limits nutzen einen HMAC der Adresse.
- Bei nicht erreichbarer Datenbank brechen Anmeldevorgänge ab (fail closed).

## Tests

- `supabase/tests/database/*.sql` (pgTAP, 796 Prüfungen): RLS auf allen Tabellen, keine anon-Rechte, fester `search_path`, keine Selbstvergabe von Rollen, Mandantentrennung, Demo-Isolation, Code-Hashing, Ablauf, Widerruf, Einmaligkeit, Rate-Limits, Einladungen; Phase 4: Mandantentrennung der Schulverwaltung, Platzgrenzen, Lizenzstatus, gesperrte Konten, Demo-Trennung bei Lizenzen.
- Unit-Tests: signierte Tokens (Fälschung, Ablauf, Zweckbindung), Passwortableitung, Validierung (PIN, Codes, Weiterleitungsziele).
- E2E: Weiterleitung geschützter Bereiche, serverseitige Validierung, sicheres Scheitern bei nicht erreichbarer Datenbank, gefälschtes Beitritts-Cookie.
- QA-Stack (Phase 11, `TESTING.md`): echte Anmeldung aller 13 Rollen/Untergruppen mit aktiver RLS; Abläufe: privater Check-in für Lehrkraft/Eltern/Support unsichtbar, Mandantentrennung über direkte URLs, Klassenbeitritt nur nach Bestätigung, Eltern nur verknüpftes Kind. Die Supabase-Nachbildung nutzt feste Test-Schlüssel und darf nie produktiv laufen.

## Bekannte Grenzen / offene Punkte

- CSP ohne `script-src`-Regeln: Next.js braucht Inline-Skripte; eine Nonce-CSP würde alle Seiten dynamisch machen. Schutz vor XSS beruht auf React-Escaping und dem Verzicht auf HTML-Rendering (`RichText`).
- **Nicht gegen ein echtes Supabase-Projekt getestet.** Die Datenbanklogik läuft gegen PostgreSQL 16 mit einer Supabase-Nachbildung; die Abläufe mit Supabase Auth (Registrierung, E-Mail-Bestätigung, Schüler-Anmeldung) sind gegen die lokale Supabase-Nachbildung getestet (Phase 11), nicht gegen Supabase selbst – vor dem Livegang einmal im echten Projekt prüfen (`DEPLOYMENT.md` §2.6).
- `x-forwarded-for` ist nur hinter einem vertrauenswürdigen Proxy (z. B. Vercel) verlässlich; beim Self-Hosting muss der Reverse Proxy den Header setzen und überschreiben.
- Die Sperre je Benutzername kann von Dritten ausgelöst werden (15 Minuten). Bewusster Kompromiss zugunsten des Schutzes vor PIN-Erraten.
- Supabase-eigene Rate-Limits und SMTP müssen im Projekt konfiguriert werden (`supabase/config.jsonc` ist die lokale Vorlage).
- `PRIVATE_CONTENT_KEYS` muss sicher gesichert werden; Verlust macht verschlüsselte Texte unlesbar. Rotation: neuen Schlüssel voranstellen, alten behalten (Neuverschlüsselung bestehender Texte noch nicht automatisiert).
- Signierte Medien-URLs können innerhalb ihrer Gültigkeit weitergegeben werden; Wasserzeichen/DRM sind nicht umgesetzt.
- Rotation von `STUDENT_PASSWORD_PEPPER` sperrt alle Schüler:innen aus (Wiederherstellung nur über Einmalcodes).
- E-Mail/Push und KI wurden nicht gegen echte Dienste getestet. Vor Aktivierung: AV-Vertrag mit SMTP-/KI-Anbieter, Datenschutz-Folgenabschätzung bzw. Abstimmung mit Schule/DSB; Systemprompts sind Schutzmaßnahmen, keine Garantie.
- `PURCHASE_TEST_MODE` darf in Produktion nicht gesetzt sein.

## Meldung von Sicherheitslücken

[PLATZHALTER] Kontaktadresse für Sicherheitsmeldungen wird vom Betreiber festgelegt.
