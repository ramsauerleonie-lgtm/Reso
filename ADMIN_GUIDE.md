# ADMIN_GUIDE – RESO | Resonanz Valley

Stand: Phase 4 (2026-12-13). Beschreibt die Verwaltungsfunktionen, die bereits umgesetzt sind. CMS, Medien, Moderation und Ablefy folgen in späteren Phasen.

## Rollen in der Administration

| Rolle | Wirkung |
|---|---|
| `super_admin` | alle Berechtigungen |
| `school_admin` | nur für die eigene Schule: Stammdaten, Lehrkräfte einladen, alle Klassen der Schule verwalten |
| `license_manager` | Lizenzen anlegen, ändern, verlängern, Aktivierungscodes erzeugen |
| `support` | nur Stammdaten lesen – keine privaten Inhalte |
| `content_manager`, `moderator` | ab Phase 7/9 |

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
- „Impuls für den Familienalltag“: bis zum CMS (Phase 9) per RPC `save_family_impulse` pflegen (Rolle Inhaltsverwaltung). Ohne veröffentlichten Impuls zeigt die App einen gekennzeichneten Platzhalter – keine eigenen Texte erfinden.

