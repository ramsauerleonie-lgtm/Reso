# ADMIN_GUIDE – RESO | Resonanz Valley

Stand: Phase 12 (2026-12-14). Beschreibt alle umgesetzten Verwaltungsfunktionen. Installation und Betrieb: `DEPLOYMENT.md`; Kauf-Anbindung: `ABLEFY_INTEGRATION.md`.

## Rollen in der Administration

| Rolle | Wirkung |
|---|---|
| `super_admin` | alle Berechtigungen |
| `school_admin` | nur für die eigene Schule: Stammdaten, Lehrkräfte einladen, alle Klassen der Schule verwalten, Umfragen und Veranstaltungen der Schule |
| `license_manager` | Lizenzen anlegen, ändern, verlängern, Aktivierungscodes erzeugen |
| `support` | Stammdaten lesen, Support-Anfragen bearbeiten – keine privaten Inhalte |
| `content_manager` | Inhalte, Medien, Übungen und Impulse pflegen und veröffentlichen; Umfragen und Veranstaltungen für alle; Feedback lesen |
| `moderator` | Community-Moderation |

Keine Rolle gibt Zugriff auf Check-ins, Reflexionen, Tagebuch oder private Nachrichten. Niemand kann die eigenen Rollen ändern. Den ersten Super-Admin einrichten: siehe `DATABASE.md`.

## Schulen (`/admin/schools`)

- **Anlegen:** Name, Land (ISO-Code), Ort, Schulart, Kontaktperson und Kontakt-E-Mail (optional). Demo-Konten können nur Demo-Schulen anlegen.
- **Bearbeiten / Status:** in der Schuldetailansicht. Eine archivierte Schule erscheint nicht mehr bei der Klassenanlage; bestehende Klassen bleiben erhalten.
- **Lehrkräfte hinzufügen:** unter `/admin/users` einen Einladungscode „Lehrkraft“ für die Schule erzeugen und weitergeben. Die Person registriert sich und löst den Code unter „Rolle freischalten“ ein.
- Die Detailansicht zeigt Klassen (aktiv/archiviert, Anzahl Schüler:innen) und Lizenzen der Schule.

## Lizenzen (`/admin/licenses`)

**Kennzahlen:** aktiv, läuft in 30 Tagen ab, wartet auf Aktivierung, abgelaufen, belegte Plätze. Filter nach Status.

**Lizenz direkt anlegen** – für eine Schule oder eine registrierte erwachsene Person (Suche per E-Mail-Adresse):
- Produkt, Start, Laufzeit in Monaten (1–60), Plätze (leer = unbegrenzt), Kauf-/Rechnungsreferenz, interne Notiz.
- Schullizenzen können alle Lehrkräfte der Schule für ihre Klassen freischalten; persönliche Lizenzen nur die Inhaber:in.

**Aktivierungscodes erzeugen** – für Lizenzen, die erst beim Einlösen einer Person zugeordnet werden:
- Produkt, Anzahl (1–100), Laufzeit, Plätze, Gültigkeit des Codes (1–365 Tage), Referenz.
- Die Codes werden **nur einmal** angezeigt (Liste, Kopieren, CSV-Export im Browser). Danach sind sie nicht mehr abrufbar; verlorene Codes über „Widerrufen“ der jeweiligen Lizenz sperren und neu erzeugen.
- Eingelöst wird unter „Meine Lizenzen“ (`/licenses`) von Lehrkräften, Eltern oder Privatpersonen – nicht von Schülerkonten. Die Laufzeit beginnt beim Einlösen.

**Lizenz bearbeiten** (`/admin/licenses/[id]`):
- Status: aktiv · pausiert (vorübergehend gesperrt) · widerrufen (endgültig; offene Aktivierungscodes werden ungültig).
- Enddatum ändern, Plätze ändern, Notiz. Werden die Plätze unter die belegte Zahl gesenkt, behalten bestehende Schüler:innen den Zugang; neue werden abgelehnt, bis wieder Plätze frei sind.
- **Verlängern** um die ursprüngliche Laufzeit: ab dem bisherigen Ende bzw. ab heute, wenn bereits abgelaufen. Zähler und Datum der letzten Verlängerung werden gespeichert.
- Die Ansicht zeigt zugeordnete Klassen und belegte Plätze.

**Ablauf:** Eine abgelaufene, pausierte oder widerrufene Lizenz sperrt die Inhalte in allen zugeordneten Klassen. Konten, Klassen und Fortschritt bleiben erhalten; nach einer Verlängerung ist alles wieder verfügbar. Erinnerungen 30 und 7 Tage vor Ablauf werden bereits erfasst; der Versand per E-Mail folgt in Phase 10.

**Plätze:** Ein Platz ist eine aktive Schüler:in in einer nicht archivierten Klasse, für die die Lizenz freigeschaltet ist. Ist die Grenze erreicht, lehnt das System weitere Beitritte, Anlagen, Importe und Klassenwechsel ab.

## Klassen und Schüler:innen (Lehrkräfte, Schul-Admins)

Die Bedienung für Lehrkräfte steht unter `/teach`:
- **Klasse anlegen:** Name, Schule, Schuljahr, Start, optional Ende → Klassencode (7 Tage, 40 Beitritte) und QR-Code.
- **Schüler:innen hinzufügen:** über Klassencode (Beitritt mit Bestätigung durch die Lehrkraft), einzeln anlegen oder per CSV/XLSX-Import. Angelegte Schüler:innen erhalten einen Einmalcode und legen damit unter „Erster Zugang oder PIN vergessen?“ ihre PIN fest.
- **Verwalten:** neuen Einmalcode ausgeben (alter wird ungültig), Zugang sperren/entsperren, in eine andere Klasse derselben Schule verschieben, aus der Klasse entfernen.
- **Programme:** unter „Programme“ je Klasse ein- oder ausschalten – nur mit gültiger Lizenz.
- **Schuljahreswechsel:** „In neues Schuljahr übertragen“ legt eine neue Klasse mit Lehrkräften, aktiven Schüler:innen und Programmen an und archiviert die alte.
- **Löschen:** nur archivierte Klassen, nur durch die Eigentümer:in, mit Eingabe des Klassennamens. Schülerkonten bleiben bestehen. Vorher Aufbewahrungsfristen mit der Schule klären.

## Hinweise zum Datenschutz

- Für Schüler:innen genügen Vorname oder Kürzel. Importdateien werden nur im Browser gelesen; das Importprotokoll enthält keine Namen.
- Exportierte Code-Listen vertraulich behandeln und nach dem Verteilen löschen.
- Die technische Umsetzung allein macht den Betrieb nicht DSGVO-konform. Auftragsverarbeitung, Aufbewahrungsfristen, Informationspflichten gegenüber Schüler:innen und Eltern sowie die Abstimmung mit den Datenschutzbeauftragten der Schulen sind organisatorisch zu regeln.

## Programme und Freischaltung (Phase 5)

- Programme, Module und Inhalte werden bis zum CMS (Phase 9) per Migration gepflegt. Module bleiben Entwürfe, bis Inhalte vorliegen.
- **Freischaltmodus je Programm:** monatlich (Standard), alle sofort oder manuell – Funktion `admin_set_program_unlock_mode` (Berechtigung `content.manage`).
- **Einzelne Module früher freischalten** für eine Klasse oder Person: `admin_set_module_unlock(modul, klasse, person, datum)`; Datum leer entfernt die Ausnahme. Jede Änderung wird protokolliert.
- Monatliche Zählung beginnt mit der ersten Freischaltung des Programms für die Klasse bzw. mit dem Lizenzbeginn. Begonnene Module bleiben verfügbar, solange die Lizenz gültig ist.
- Übungsantworten und Notizen der Teilnehmenden sind auch für Administrator:innen nicht einsehbar.

## Community und Moderation (Phase 7)

- **Schalter je Schule** (Schulverwaltung → Schule): Community, Nachrichten, Schüler-1:1-Nachrichten.
- **Moderation** (`/moderation`): Warteschlange (vorab moderierte Beiträge), Meldungen, Einschränkungen. Lehrkräfte moderieren ihre Klassen-/Schulräume; die globale Moderation (Rolle `moderator` ohne Schulbezug) die schulübergreifenden Räume und gemeldete Inhalte.
- **Aufdecken anonymer Beiträge:** nur globale Moderation, nur zu einer Meldung, mit Begründung; wird protokolliert und der Person mitgeteilt. Vor dem Einsatz Rechtsgrundlage mit Schule/DSB klären.
- **Einschränkungen** (nur lesen) 1–30 Tage, mit Begründung; keine automatischen Sanktionen. Meldende Personen bleiben unsichtbar.
- Die Community-Regeln sind ein Entwurf und müssen vor dem Einsatz fachlich und rechtlich geprüft werden.

## Schulübergreifende Projekte (Phase 7a)

- Lehrkräfte laden Partnerschulen aus den Projekteinstellungen ein. Die Anfrage erscheint unter **Administration → Schulübergreifende Projekte** (`/admin/projects`) bei der Schuladministration beider Schulen.
- Die eingeladene Schule benennt beim Zustimmen eine verantwortliche Lehrkraft; diese nimmt Schüler:innen der eigenen Schule auf.
- Aktiv erst nach beiden Zustimmungen. Beenden können die Projektlehrkräfte und die Schuladministration beider Schulen; Mitglieder der Partnerschule verlieren dann den Zugriff.
- Teilnehmende sehen voneinander nur Anzeigename und Schule; Beiträge von Schüler:innen werden vorab freigegeben; es gibt keine Nachrichten zwischen Schulen. Vor dem Einsatz die Zusammenarbeit mit den Datenschutzbeauftragten beider Schulen abstimmen.

## Eltern und Impulse (Phase 8)

- Eltern verbinden sich mit einem Eltern-Code der Klassenlehrkraft. Sie sehen Programme, abgeschlossene Module und Lerneinheiten pro Woche – nie Check-ins, Reflexionen, Antworten oder Nachrichten. Das Kind sieht unter **Profil → Datenschutz**, welche Elternkonten verbunden sind.
- Verbindungen lösen: das Elternteil selbst oder Support mit `users.manage_roles` (protokolliert). Kinder wenden sich an die Lehrkraft.
- Eltern-Materialien sind Modulinhalte mit Zielgruppe „Eltern“; sie werden sichtbar, sobald das Modul für das Kind freigeschaltet ist.
- „Impuls für den Familienalltag“: unter **Inhalte → Familien-Impulse** pflegen (Rolle Inhaltsverwaltung). Ohne veröffentlichten Impuls zeigt die App einen gekennzeichneten Platzhalter – keine eigenen Texte erfinden.


## Inhalte (CMS, Phase 9) – `/admin/content`

- **Programme → Module → Inhalte → Übungen.** Alles startet als Entwurf; „Veröffentlichen“ nur mit Freigaberecht. Reihenfolge per Ziehen oder mit den Pfeil-Schaltflächen.
- **Sprachen:** Texte je Sprache (Deutsch/Englisch) über die Reiter pflegen; leere Sprachen werden nicht gespeichert.
- **Fehlende Inhalte nie erfinden:** Unbekannte Titel als „[Inhalt folgt]“ bzw. `[PLATZHALTER]`, Module als „Platzhalter-Modul“ markieren.
- **Archivieren statt Löschen:** Gelöscht werden können nur Entwürfe ohne Lernspuren. Archivierte Inhalte sind für Lernende unsichtbar; Fortschritte bleiben.
- **Fassungen:** Vor jeder Änderung wird der bisherige Stand gesichert (50 je Element). „Wiederherstellen“ setzt Texte und Einstellungen zurück.
- **Formatierung:** `## Überschrift`, `- Liste`, `1. Liste`, `**fett**`, `*kursiv*`, `[Link](https://…)`; Bilder über „Bild einfügen“. Kein HTML.
- **Übungen:** Einfach-/Mehrfachauswahl, Freitext, Reflexionsfrage, Skala, Checkliste, Zuordnung. Die Art lässt sich nicht mehr ändern, sobald Antworten vorliegen. Antworten sind privat und für die Redaktion nicht sichtbar.
- **Freischaltung:** pro Programm „Monatlich“, „Alle sofort“ oder „Nur manuell“; pro Modul optional „Freischaltung nach Tagen“.

### Medien – `/admin/content/media`

| Art | Formate | Grenze |
|---|---|---|
| Video | MP4, WebM | 2 GB |
| Audio | MP3, M4A/AAC, OGG | 500 MB |
| PDF | PDF | 100 MB |
| Bild | JPEG, PNG, WebP | 10 MB |
| Untertitel | WebVTT (.vtt) | 1 MB |

- Dateien liegen im privaten Bucket `program-media` und werden nur über kurz gültige Links an berechtigte Personen ausgeliefert. Keine Umwandlung – Videos vorher im Zielformat (z. B. H.264/AAC in MP4, sinnvolle Bitrate) exportieren.
- **Supabase-Einstellung prüfen:** Das globale Upload-Limit des Projekts (Storage → Settings) muss mindestens so groß sein wie das Bucket-Limit (2 GB), sonst gilt das kleinere Limit. Uploads erfolgen in einem Stück; bei Abbruch die Datei erneut hochladen (unvollständige Einträge sind als „Unvollständig“ markiert und können gelöscht werden).
- Löschen ist nur möglich, wenn die Datei nirgends verwendet wird (Inhalt, Untertitel, Cover, Bild im Text).

## Support (Phase 9) – `/admin/support`

- Warteschlange sortiert nach Priorität; Filter „Offen & laufend“, „Mir zugewiesen“ und je Status. Datenschutzanfragen kommen automatisch mit Priorität „Hoch“.
- Antworten setzen den Status auf „Wartet auf Antwort“; antwortet die anfragende Person, öffnet sich die Anfrage wieder. Interne Notizen sieht nur das Support-Team.
- Sichtbar sind nur Stammdaten der anfragenden Person (Name, Rollen, Schulen) – nie Check-ins, Reflexionen, Antworten oder Nachrichten. Es gibt keine Anmeldung „als Benutzer:in“.
- Anhänge (Bild/PDF bis 5 MB) können nur Erwachsene und der Support hochladen; sie werden 90 Tage nach dem Schließen gelöscht (Zeitplan ab Phase 10).

## Benutzer und Einstellungen (Phase 9)

- `/admin/users`: Suche nach Name oder Benutzername, E-Mail nur als vollständige Adresse (nur Erwachsene). Details zeigen Stammdaten, Schulen/Klassen, Rollen. Rollen vergeben/entziehen und Konten sperren nur mit `users.manage_roles`; Sperren braucht eine Begründung (Audit). Eigene Rollen/das eigene Konto sind nicht änderbar.
- `/admin/settings`: Wochenziel (1–50) und Punktewerte (0–100). Punkte gibt es nie für Check-ins oder Stimmungen und nie als Abzug.

## Umfragen (Phase 9a) – `/surveys`

- Anlegen: Admins mit `surveys.manage` für alle oder eine Schule, Lehrkräfte für eigene Klassen. Neue Umfragen sind Entwürfe; „Vorschau“ zeigt den Fragebogen ohne zu speichern.
- Zielgruppe je Bereich: Klasse → Schüler:innen/Eltern, Schule → zusätzlich Lehrkräfte, alle → zusätzlich private Teilnehmer:innen. Mit Schüler:innen ist die Umfrage immer anonym; namentliche Umfragen nur für Erwachsene.
- Auswertung: anonym erst ab 5 Antworten, Freitext erst ab 10 (gemischt, ohne Datum). CSV: anonym nur Zusammenfassung; namentlich zusätzlich alle Antworten (wird protokolliert).
- Nach der ersten Antwort sind Fragen, Zielgruppe, Anonymität und Wiederholung fest. Löschen entfernt alle Antworten.
- Bitte keine Fragen stellen, die einzelne Personen erkennbar machen (z. B. Name, Geburtsdatum, sehr spezielle Merkmale).

## Veranstaltungen (Phase 9a) – `/events`

- Anlegen: Admins mit `events.manage` (alle/Schule), Lehrkräfte für eigene Klassen und ihre Schule. Entwürfe sind nur für Verwaltende sichtbar.
- Meeting-Links nur https; sichtbar erst nach Anmeldung. Plätze und Anmeldeschluss optional.
- Mit Anmeldungen kann eine Veranstaltung nur abgesagt, nicht gelöscht werden. Die Teilnehmendenliste (Name + Rolle) sehen nur Verwaltende.
- Erinnerungen (1 Stunde/1 Tag vorher) erscheinen in der App und – nach Opt-in, wenn eingerichtet – per E-Mail/Push.

## Feedback (Phase 9a) – `/admin/feedback`

- Recht `feedback.read`. Feedback enthält keine Namen, nur Rolle, Bewertung, Text und Datum. Status: neu → gelesen → erledigt. Es gibt keine Antwortfunktion; Rückfragen laufen über den Support.

## Integrationen (Phase 10) – `/admin/integrations`

- Recht `licenses.manage`. Zeigt, welche Kanäle eingerichtet sind (E-Mail, Push, Zeitpläne, Kauf-Anbindung, Testmodus, KI) – ohne Geheimnisse.
- **Produktzuordnung:** je Produkt die Kennung des Shops eintragen (Buchstaben, Ziffern, `-_.:`); jede Kennung nur einmal.
- **Kaufprotokoll:** E-Mail-Adressen maskiert. Status: verarbeitet, wartet auf Konto (Käufer:in muss sich mit derselben bestätigten Adresse registrieren und auf `/licenses` „Käufe übernehmen“ wählen), Fehler (z. B. unbekanntes Produkt → Zuordnung ergänzen, dann „Erneut versuchen“), ignoriert, doppelt.
- **Testmodus** (`PURCHASE_TEST_MODE=true`, nur Test-/Staging-Umgebung): fiktive Käufe mit Adressen wie `name@example.com` durchlaufen dieselbe Verarbeitung.
- **Ablefy:** Eine direkte Anbindung ist noch nicht aktiv, weil die offizielle Dokumentation fehlt. Bis dahin Lizenzen per Aktivierungscode oder direkt unter `/admin/licenses` vergeben.

## Mitteilungen der Verwaltung (Phase 10) – `/admin/notices`

- Recht `notices.send`: Super-Admin an alle oder eine Schule, Schul-Admin nur an die eigene Schule. Zielrollen wählbar (private Teilnehmer:innen nur global). Höchstens 10 Mitteilungen pro Tag. Nur sachliche Inhalte, keine Werbung, kein Druck.

## Benachrichtigungen und Zeitpläne (Phase 10)

- Nutzer:innen stellen unter `/settings/notifications` je Bereich ein, ob sie Hinweise in der App, per E-Mail oder Push erhalten (E-Mail/Push nur Erwachsene, nur wenn eingerichtet).
- E-Mail: `SMTP_HOST`, `SMTP_PORT`, `SMTP_SECURE`, `SMTP_USER`, `SMTP_PASS`, `SMTP_FROM`. Push: VAPID-Schlüsselpaar erzeugen (`npx web-push generate-vapid-keys`), `NEXT_PUBLIC_VAPID_PUBLIC_KEY`, `VAPID_PRIVATE_KEY`, `VAPID_SUBJECT`.
- Zeitpläne: `CRON_SECRET` (mind. 32 Zeichen) setzen und die Plattform so einrichten, dass sie `/api/cron/dispatch` (alle 5–15 Min.), `/api/cron/scheduled` (stündlich) und `/api/cron/cleanup` (täglich) mit `Authorization: Bearer <CRON_SECRET>` aufruft. Ohne Zeitplan bleiben Hinweise in der App sichtbar, aber E-Mails/Push, Lizenz- und Termin-Erinnerungen sowie Löschfristen laufen nicht.

## KI (Phase 10, standardmäßig aus) – `/admin/settings`

- Voraussetzung: `AI_PROVIDER=anthropic`, `ANTHROPIC_API_KEY`, optional `AI_MODEL`; vorher AV-Vertrag und Abstimmung mit Schule/DSB.
- Assistent: einschalten und Rollen wählen (Lehrkräfte, Eltern, private Teilnehmer:innen, Administration). Schüler:innen sind bewusst nicht wählbar. Der Assistent stellt keine Diagnosen, ersetzt keine Beratung und sieht keine Check-ins oder Reflexionen.
- KI-Moderation: prüft neue Beiträge/Kommentare Erwachsener und markiert sie in der Moderation („KI-Hinweise“). Entscheidung trifft immer ein Mensch; „Geprüft – erledigt“ entfernt den Hinweis (protokolliert).

## App auf Geräten (Phase 12)

- RESO ist eine installierbare Web-App (PWA). Unter `/settings` → „App installieren“:
  - **Android/Chrome/Edge:** Schaltfläche „Installieren“ (falls der Browser sie anbietet), sonst Browsermenü → „App installieren“.
  - **iPhone/iPad (Safari):** „Teilen“ → „Zum Home-Bildschirm“.
- Die installierte App startet im Bereich der jeweiligen Rolle. Ohne Internet zeigt sie nur einen Hinweis – aus Datenschutzgründen werden keine Inhalte auf dem Gerät gespeichert. Abmelden auf geteilten Geräten (z. B. Klassen-Tablets) nicht vergessen.
- Nach einem Update erscheint „Neue Version verfügbar – Aktualisieren“. Wer „Später“ wählt, erhält die neue Fassung spätestens, nachdem die App vollständig geschlossen und wieder geöffnet wurde.
- App-Symbol: derzeit Platzhalter, bis das Originallogo vorliegt.

## Betrieb, Backup, Wiederherstellung

Installation, Updates, Zeitpläne, Backup-Strategie und Wiederherstellungsprobe: `DEPLOYMENT.md`. Datenschutz-Angaben für Schulen und Datenschutzbeauftragte: `PRIVACY.md`.
Kurz für Administrator:innen:
- Vor jeder größeren Änderung (z. B. Löschen eines Programms) prüfen, ob das letzte Backup gelungen ist.
- Betroffenenanfragen (Auskunft, Löschung eines Kontos) werden derzeit manuell bearbeitet (siehe `PRIVACY.md` §6) – Vorgang dokumentieren.
- Sicherheitsvorfall (z. B. verlorenes Admin-Gerät): Konto unter `/admin/users` sperren, Passwort zurücksetzen lassen, Vorfall an die verantwortliche Stelle melden.
