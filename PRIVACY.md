# PRIVACY – RESO | Resonanz Valley

Technische Datenschutz-Dokumentation: welche Daten die App verarbeitet, wer sie sieht, wie sie geschützt und wann sie gelöscht werden.

> **Keine Rechtsberatung.** Die Technik allein macht die App nicht DSGVO-konform. Vor dem Einsatz muss die verantwortliche Organisation (ggf. mit Datenschutzbeauftragter/m und den Schulen) u. a. Folgendes erstellen bzw. prüfen: Verzeichnis der Verarbeitungstätigkeiten, Datenschutz-Folgenabschätzung (Kinder, Gefühlsdaten), Rechtsgrundlagen und Einwilligungen (inkl. Eltern bei Kindern), Datenschutzerklärung und Nutzungsbedingungen (derzeit `[PLATZHALTER]`), AV-Verträge mit allen Anbietern, Lösch- und Berechtigungskonzept, Umgang mit Betroffenenanfragen. Dieses Dokument liefert dafür die technischen Angaben.

Einsatz laut Auftraggeberin: unternehmensintern, nicht öffentlich. Suchmaschinen werden ausgeschlossen (`noindex`, `robots.txt`).

## 1. Grundsätze in der Umsetzung
- **Datenminimierung:** Schüler:innen brauchen keine E-Mail-Adresse (Alias, Benutzername, PIN). Keine Werbung, kein Tracking, keine Analyse-Dienste, keine Drittanbieter-Schriften (lokal gebündelt).
- **Privat als Standard:** Check-ins, Reflexionsbuch, Ziele, Stärken, Übungsantworten, Notizen sehen nur die Eigentümer:innen – auch nicht Lehrkräfte, Eltern, Support oder Super-Admins. Teilen nur einzeln, ausdrücklich, protokolliert und widerrufbar.
- **Durchsetzung in der Datenbank:** Row Level Security auf jeder Tabelle; sensible Bereiche nur über geprüfte Funktionen. Die Oberfläche ist nicht die einzige Schranke.
- **Keine Bewertung von Gefühlen:** keine Diagnosen, keine Auswertung von Stimmungen in Statistiken, keine Punkte für Gefühlszustände.
- **Demo-Trennung:** Demo-Konten und -Schulen sind technisch von echten Daten getrennt.

## 2. Datenkategorien

| Kategorie | Beispiele | Wer sieht es | Schutz |
|---|---|---|---|
| Konto | Anzeigename/Alias, Benutzername (Kinder), E-Mail (nur Erwachsene), Rollen, Sprache | die Person; Lehrkraft der Klasse (Name, Benutzername, Zugangsstatus); Support/Admins nur Stammdaten (E-Mail nur Erwachsener, nur exakte Suche) | RLS, Rollen nur über protokollierte Vergabe |
| Schule/Klasse | Schul-, Klassenzugehörigkeit, Beitrittsanfragen | Lehrkräfte der Klasse, Schuladmins der Schule | Mandantentrennung per RLS |
| Zugangscodes | Klassen-, Einmal-, Eltern-, Aktivierungscodes | – (nur einmal angezeigt) | nur gehasht gespeichert, ablaufend, rate-limitiert |
| Lernaktivität | abgeschlossene Inhalte/Module, Zeitpunkte | die Person; Lehrkraft nur Modulanzahl + letzte Aktivität; Eltern nur Wochenzahlen/abgeschlossene Module ohne Uhrzeit | Zugriff nur über Funktionen |
| **Persönliche Entwicklung** | Check-ins (Stimmung, Energie, Notiz), Reflexionsbuch, Ziele, Stärken | nur die Person; Lehrkraft nur einzeln geteilte Einträge (jeder Abruf protokolliert) | RLS nur Eigentümer:in; Freitexte zusätzlich **AES-256-GCM** (an Person und Feld gebunden) |
| Übungsantworten, Notizen, Merkliste | Workbook-Antworten | nur die Person | RLS nur Eigentümer:in |
| Community/Nachrichten | Beiträge (auch pseudonym), Kommentare, 1:1-Nachrichten | Gruppenmitglieder; Moderation ohne pauschalen Lesezugriff; Aufdecken pseudonymer Autor:innen nur mit Meldung + Begründung + Protokoll | RPC-only, Rate-Limits |
| Projekte | Aufgaben, Material (Text/Links), Ergebnisse | Projektmitglieder; freigegebene Ergebnisse ohne Namen | RPC-only |
| Umfragen/Feedback | Antworten | Ergebnisse erst ab 5 Antworten, Freitext ab 10; anonyme Antworten ohne Person und Datum; Feedback nur mit Rolle | RPC-only |
| Support | Anfragen, Anhänge (nur Erwachsene, Bild/PDF ≤ 5 MB) | die Person, Support | Anhänge privat, 90 Tage nach Abschluss gelöscht |
| Benachrichtigungen | Art, öffentlicher Titel, Link | nur die Person | nie Nachrichteninhalte, Check-ins oder Namen anderer |
| Protokolle | Audit-Log (wer hat was verwaltet), Abrufprotokoll geteilter Einträge | berechtigte Admins bzw. die betroffene Person | nicht änderbar |
| Technische Daten | Sitzungs-Cookies, Rate-Limit-Schlüssel | – | IP-Adressen nie gespeichert, nur HMAC-Pseudonym (1 Tag) |

## 3. Speicherorte und Empfänger

| Anbieter/Ort | Zweck | Daten | Hinweis |
|---|---|---|---|
| Supabase (EU-Region, zu wählen) | Datenbank, Auth, Dateien | alle App-Daten | AV-Vertrag nötig |
| Hosting (Vercel EU oder eigener Server) | App-Ausführung | Anfragen, Plattform-Logs | AV-Vertrag bzw. eigene Infrastruktur; Log-Aufbewahrung kurz halten |
| SMTP-Anbieter (optional) | E-Mails an Erwachsene nach Opt-in | Adresse, Art + öffentlicher Titel | nur Text, kein Inhalt |
| Push-Dienste der Browser (optional) | Zustellung von Push | Geräte-Endpunkt | Nutzlast ohne Inhalt: „Neue Benachrichtigung in RESO“ |
| KI-Anbieter (optional, aus) | Assistent für Erwachsene, Moderationshinweise | Fragen Erwachsener, Beiträge Erwachsener | nie Check-ins, Reflexionen, Profildaten, Texte von Kindern; Gespräche nicht gespeichert (nur im geöffneten Browserfenster) |
| Kauf-Anbieter (Ablefy, nicht angebunden) | Lizenzfreischaltung | Kaufereignis, E-Mail des Käufers | E-Mail nach Zuordnung gelöscht/maskiert |

Es gibt keine Übermittlung an Werbe- oder Analysedienste.

## 4. Auf dem Gerät
- **Cookies** (technisch notwendig): Anmeldesitzung (Supabase), Sprache (`NEXT_LOCALE`), kurzlebiges signiertes Beitritts-Cookie während des Klassenbeitritts (`reso_join`).
- **Browser-Speicher:** Darstellung (Hell/Dunkel, Schriftgröße) als Geräteeinstellung; keine personenbezogenen Inhalte.
- **PWA/Offline-Speicher:** nur öffentliche Programmdateien, Icons und eine Offline-Seite. **Keine** Seiten, Daten, Medien, Check-ins, Nachrichten oder Benachrichtigungen (automatisiert geprüft: `npm run test:pwa`). Ohne Netz zeigt die App nur einen Hinweis.
- Kein „Angemeldet bleiben“; Abmelden beendet die Sitzung.

## 5. Löschfristen (umgesetzt)

| Daten | Frist |
|---|---|
| Rate-Limit-Einträge (pseudonym) | 1 Tag |
| Benachrichtigungen | gelesen: 90 Tage · alle: höchstens 365 Tage |
| Versand-Warteschlange E-Mail/Push | 30 Tage; nicht zustellbare Einträge verfallen nach 7 Tagen |
| Support-Anhänge | 90 Tage nach Abschluss der Anfrage |
| Check-ins, Reflexionen, Ziele | durch die Person jederzeit löschbar |
| Kauf-E-Mail | nach Zuordnung oder „Ignorieren“ gelöscht, im Protokoll maskiert |
| Codes | ablaufend; nur Hash gespeichert |

Die Löschfristen laufen über den Zeitplan `/api/cron/cleanup` (täglich) – ohne eingerichteten Zeitplan wird nicht gelöscht.

**Offen (Entscheidung der Organisation):** Aufbewahrung von Audit-Log, Community-Beiträgen/-Meldungen und Nachrichten; Umgang mit Konten nach Schulwechsel oder Ende der Lizenz; Frist für inaktive Konten; Aufbewahrungsdauer der Backups (Vorschlag in `DEPLOYMENT.md` §5).

## 6. Betroffenenrechte – Stand
- Einsehen: Personen sehen ihre eigenen Daten in der App; Kinder sehen unter „Datenschutz & Freigaben“, was Eltern sehen.
- Berichtigen: Profil, Einträge, Ziele selbst bearbeitbar.
- Löschen einzelner Einträge: selbst möglich.
- **Noch nicht umgesetzt:** Selbstbedienungs-Export aller Daten und vollständige Kontolöschung durch die Person. Bis dahin bearbeitet die Organisation solche Anfragen manuell (Supabase-Dashboard, mit Protokoll). Hinweis: Check-in-/Reflexionstexte sind verschlüsselt; ein Export braucht die App-Schlüssel.

## 7. Technische und organisatorische Maßnahmen (Auszug)
Details in `SECURITY.md`.
- Transportverschlüsselung (HTTPS, HSTS), Sicherheits-Header, kein Einbetten in fremde Seiten.
- RLS auf allen Tabellen, `anon` ohne Tabellenrechte, geprüfte Datenbankfunktionen mit festem `search_path`.
- Verschlüsselung privater Freitexte mit Schlüsselring (Rotation möglich).
- Rate-Limits für Anmeldung, Codes, Nachrichten, Support, Feedback.
- Rollenvergabe nur durch Berechtigte, protokolliert; kein „Als Benutzer anmelden“.
- Automatisierte Tests für Rollen, Mandanten, Demo-Trennung und Datenschutzabläufe (`TESTING.md`).
- Backup verschlüsselt, Schlüssel getrennt verwahrt (`DEPLOYMENT.md` §5).
