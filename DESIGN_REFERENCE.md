# DESIGN_REFERENCE – RESO | Resonanz Valley

> Phase‑1-Analyse der Designvorlage. Stand: 2026‑12‑13.

## 1. Quelle

| Erwartet laut Master-Prompt | Tatsächlich geliefert |
|---|---|
| `03 – Design – Reso.pdf`, 21 Seiten | `03 – Design – Reso.docx` (Word), **11 Bildtafeln** à 1690 × 930 px |
| Lehrkräfte-, Eltern-, Admin-, Community-, Ablefy-, Support-Screens (PDF‑S. 2–20) | **Nur Schüler:innen-Perspektive** (44 Smartphone-Screens, davon 40 verschieden) |

Ablage im Repo: `docs/design/03 - Design - Reso.docx` und die extrahierten Tafeln `docs/design/boards/board-01.png` … `board-11.png`.

**Konsequenz:** Die Seitenverweise des Master-Prompts („entsprechend Seite 4/9/10/16/19 der PDF“) lassen sich mit dieser Datei nicht einlösen. Wo keine Vorlage existiert, werden Screens aus dem hier dokumentierten Designsystem abgeleitet und als **„abgeleitet, keine Vorlage“** gekennzeichnet (siehe §5).

Weitere Beobachtungen:
- Die Mockups sind erkennbar KI-generiert (z. B. Unterzeile „GUNDOI KOITSCHERA“ statt „GUNDL KUTSCHERA“ auf Tafel 11, uneinheitliche Icon-Strichstärken). Sie sind **Stil- und Ablaufreferenz, keine pixelgenaue Spezifikation**.
- Das Logo ist nur als gerenderter Bestandteil der Mockups vorhanden. **Keine Originallogodatei** → temporärer, gekennzeichneter Platzhalter (siehe §4).
- Tafel 11 ist eine Variante von Tafel 7 (aktiver Tab „Heute“ statt „Wissen“) → Übungen sind sowohl aus „Heute“ (Tagesübung) als auch aus „Wissen“ erreichbar.
- Rahmen, Statusleisten (9:41), Tafelüberschriften und nummerierte Kreise gehören **nicht** zur App.

## 2. Tafel → Screen → Funktion → Route

Routen ohne Locale-Präfix notiert; tatsächlich `/{locale}/…` (next-intl, `de` Standard). Tab = aktiver Bottom-Tab in der Vorlage.

### Tafel 01 – Einstieg mit Klassencode (Tab: Heute)
| # | Screen | Inhalte / Funktionen | Route |
|---|---|---|---|
| 1 | Willkommen | Großes Logo, „Resonanz beginnt bei dir.“, „Lerne, übe und wachse in deinem Tempo.“, hellblaue Wellen, Gold-Button „Mit Klassencode starten“ (Play-Icon), Link „Ich habe bereits ein Konto“ | `/` |
| 2 | Klassencode | „Klassencode eingeben“, Hinweis „Den Code erhältst du von deiner Schule oder deinem Trainer.“, segmentierte Code-Eingabe `JOY-7B-2026` (3‑2‑4 Zeichen mit Trennern), Gold „Code prüfen“, Link „Privaten Zugang verwenden“ | `/join` |
| 3 | Zugang gefunden | „Das ist deine Klasse“, Karte: Schulicon, Schulname, Klasse, Programm, grünes Badge „Gültiger Zugang“, „32 Plätze · gültig bis 31.07.2027“, Gold „Klasse beitreten“, „← Anderen Code eingeben“ | `/join/confirm` |
| 4 | Persönlicher Zugang | „Dein persönliches Profil“: Vorname oder Alias, Benutzername, persönliche PIN (4–6 Ziffern, Auge-Toggle), Hinweis „Der Klassencode ist für alle gleich. Deine PIN gehört nur dir.“, Checkbox „Auf diesem Gerät angemeldet bleiben“, Gold „Profil erstellen“ | `/join/profile` |

### Tafel 02 – Onboarding (4 Schritte, Segment-Fortschritt oben)
| # | Screen | Inhalte / Funktionen | Route |
|---|---|---|---|
| 1 | Datenschutz | „Deine Daten gehören dir“; 3 Infokarten (Check-ins bleiben privat / Du entscheidest, was du teilst / Trainer sehen nur freigegebene Inhalte); Pflicht-Checkbox „Ich habe die Hinweise verstanden“; Navy „Weiter“ | `/onboarding/privacy` |
| 2 | Freigaben | „Wie möchtest du teilen?“ Radio-Karten: **Jedes Mal entscheiden** (vorausgewählt) / Immer privat / Mit meinem Trainer teilen; Hinweis „Du kannst das später ändern.“; Navy „Auswahl speichern“ | `/onboarding/sharing` |
| 3 | Ziele | „Was möchtest du stärken?“ Mehrfachauswahl **max. 4** aus 6 Kacheln (Innere Ruhe, Energie, Verbundenheit, Zuversicht, Selbstvertrauen, Lernen); gewählte Kacheln gold getönt mit Gold-Häkchen; Navy „Weiter“ | `/onboarding/goals` |
| 4 | Bereit | „Willkommen in Resonanz“ / „Schön, dass du hier bist.“, Berglandschaft mit Logo, Karte „Klasse 7B · School of Joy“, Checkliste (Zugang eingerichtet, Datenschutz gewählt, Ziele gespeichert), Gold „App entdecken“ | `/onboarding/ready` |

### Tafel 03 – Heute & Check-in (Tab: Heute)
| # | Screen | Inhalte / Funktionen | Route |
|---|---|---|---|
| 1 | Heute | „Guten Morgen, Mia“ (tageszeitabhängig), „Wie bist du heute in Resonanz?“, Ring „72 % Deine Resonanz“ (Navy/Gold), Gold „Check-in starten“, „Heute zugewiesen“ (Modul 3 · Gefühle verstehen), „Tagesübung“ (3 Minuten Ruhe) | `/today` |
| 2 | Check-in 1 | „Wie geht es dir gerade?“ Skala 1–5 für Energie, Innere Ruhe, Verbundenheit, Zuversicht (gewählter Wert = Navy-Kreis); „Was beschäftigt dich heute?“ (0/200); Navy „Weiter“ | `/checkin` (Schritt 1) |
| 3 | Reflexion | „Dein Moment“, Karte „Was hat dir heute gutgetan?“ mit Herz, Textfeld 0/500, optionale Themen-Chips Schule/Freunde/Familie/Ich selbst; Navy „Check-in speichern“ | `/checkin` (Schritt 2) |
| 4 | Sichtbarkeit | „Wer darf diesen Eintrag sehen?“ Karten „Nur ich“ (Standard) / „Mit Frau Berger teilen“; Gold „Privat speichern“, Link „Teilen und speichern“ | `/checkin` (Schritt 3, nur bei Einstellung „Jedes Mal entscheiden“) |

Der Master-Prompt beschreibt einen zweistufigen Check-in; die Vorlage hat einen dritten Sichtbarkeitsschritt. Er wird übernommen (Datenschutz-Gewinn), aber nur angezeigt, wenn die Freigabe-Voreinstellung „Jedes Mal entscheiden“ ist.

### Tafel 04 – Programme (Tab: Programme)
| # | Screen | Inhalte / Funktionen | Route |
|---|---|---|---|
| 1 | Meine Programme | Segment „Meine | Entdecken“; „Zugewiesen“ (Karte mit Cover, Klassen-Chip, Fortschrittsbalken 42 %); „Frei verfügbar“ (Mentaler Urlaub · Erwachsene, Mentale Fitness für Jugendliche · Jugendliche, School of Joy – English · Klasse 7–10) | `/programs` |
| 2 | Alle Produkte | „Programme entdecken“, Filter-Chips Alle/Schule/Jugendliche/Erwachsene, große Bildkarten je Programm | `/programs/discover` |
| 3 | Programmdetails | Titel, Cover, Chips (12 Module · Klasse 7B · ✓ Zugewiesen), Beschreibung, „42 % abgeschlossen · 5 von 12 Modulen“, Navy „Weiterlernen“, Sekundär „Module ansehen“ | `/programs/[slug]` |
| 4 | Module | „School of Joy“, „5 von 12 Modulen“ + Balken; Modulkarten mit Nummernkreis, Titel, Video/Audio/Workbook-Icons, Status: ✓ abgeschlossen (grün), aktiv (Navy-Rahmen, Chevron), gesperrt (grau, Schloss); „Passendes Wissen“ | `/programs/[slug]/modules` |

### Tafel 05 – Modul & Medien (Tab: Programme)
| # | Screen | Inhalte / Funktionen | Route |
|---|---|---|---|
| 1 | Modulübersicht | „Modul 3 / Gefühle verstehen“, „1 von 3 abgeschlossen“ + Segmentbalken; Zeilen Video · 08:24 (✓ Abgeschlossen), Audio · 12:10 (gelbes Badge „Als Nächstes“), Workbook · 6 Seiten („Noch nicht gestartet“), „Passendes Wissen · 3 Theorietexte entdecken“; Navy „Audio starten“ (= nächster Schritt) | `/programs/[slug]/modules/[n]` |
| 2 | Video | Player mit Bergbild-Poster, Pause, Fortschritt (gold Punkt), Zeit 02:16/08:24, Lautstärke, Vollbild; „In dieser Einheit“ (Lernziele mit Navy-Häkchen); Sekundär „Video abschließen“ (grünes Häkchen) | `…/[n]/video` |
| 3 | Audio | Runde Bergillustration mit Logo, „Audioübung · 12:10“, goldene Fortschrittsleiste, 1x-Geschwindigkeit, −15/+15 s, großer Navy-Play/Pause, Lautstärke, Schalter „Bildschirm beim Hören dimmen“, Navy „Als abgeschlossen markieren“ | `…/[n]/audio` |
| 4 | Workbook | „Workbook“, Chip „Modul 3 · 6 Seiten“, „Seite 2 von 6“ + Balken, Frage + liniertes Antwortfeld (handschriftlich wirkende Schrift), Aktionen Notiz/Foto/Speichern, Sekundär „Zurück“, Gold „Weiter“, „PDF herunterladen“ | `…/[n]/workbook` |

### Tafel 06 – Wissen (Tab: Wissen) — **nicht im Master-Prompt, neu**
| # | Screen | Inhalte / Funktionen | Route |
|---|---|---|---|
| 1 | Wissensbibliothek | Suche „Thema suchen“, Hero „Gefühle verstehen · Passend zu Modul 3 · 6 Min. Lesezeit“, Themen-Chips (Emotionen, Beziehungen, Mentale Fitness, Lernen), „Für dich empfohlen“, „Neu“, Merken-Icon | `/library` |
| 2 | Suchen & Filtern | „Theorie entdecken“, Suchfeld mit Löschen, Programm-Chips, aufklappbare Themen-Checkliste (Selbstkompetenz, Kommunikation, Innere Balance), Trefferanzahl „12 Theorietexte“ | `/library/search` |
| 3 | Themenbereich | Hero „Emotionale Intelligenz“, Theorietexte-Liste, „Passende Module“ | `/library/topics/[slug]` |
| 4 | Theorietext | Titel, Lesezeit, Programm, Fließtext, Zitatkarte, Aktionen Speichern/Notiz/**Vorlesen**, „Passend dazu“: Navy „Zum Modul“, Sekundär „Passende Übung“ | `/library/articles/[slug]` |

### Tafel 07 / 11 – Übungen (Tab: Wissen bzw. Heute)
| # | Screen | Inhalte / Funktionen | Route |
|---|---|---|---|
| 1 | Übungen | Suche, „Was brauchst du gerade?“ Chips Ruhe/Energie/Mut/Verbindung, Hero-Übung mit Play, „Für heute“, „Alle Übungen · Filter“, Merken | `/exercises` |
| 2 | Übungsdetails | Cover, Meta (Audio · 3 Minuten · Innere Ruhe), Beschreibung, „Das bringt dir diese Übung“ (Ankommen, Atmen, Fokus finden), Gold „Übung starten“, Sekundär „Speichern“, „Passende Theorie“ | `/exercises/[slug]` |
| 3 | Übung läuft | Vollbild ohne Navigation: ✕, Ton-Icon, animierter Atemkreis „Einatmen“, Restzeit 02:14, Welle, „Atme ruhig in deinem Tempo.“, Navy Pause | `/exercises/[slug]/play` |
| 4 | Abgeschlossen | Grüner Häkchen-Kreis, „Gut für dich gesorgt“, „Wie fühlst du dich jetzt?“ 5 Smileys (freiwillig, privat), „Was möchtest du festhalten?“ 0/250, Gold „Speichern und beenden“, Link „Noch eine Übung“ | `/exercises/[slug]/done` |

### Tafel 08 – Fortschritt (Tab: Fortschritt)
| # | Screen | Inhalte / Funktionen | Route |
|---|---|---|---|
| 1 | Fortschritt | Glocke im Header; Hero „5 Tage in Resonanz“; Wochenserie Mo–So (gold ✓ / leer); Kacheln 2 Module abgeschlossen · 6 Übungen · 4 Check-ins; „Wochenbalance“ Ring 72 % + „+14 % vs. letzte Woche“; Linienchart „Dein Verlauf – letzte 7 Tage“ | `/progress` |
| 2 | Kalender | „Dein Verlauf“, Monatskalender, Punkte Check-in (Navy) / Übung (Gold) / Lernen (Grün), Tagesliste mit Uhrzeit | `/progress/calendar` |
| 3 | Eintragsdetails | „12. Mai“, „Deine Werte“ (4 Dimensionen, je farbiges Icon, x von 5), „Deine Reflexion“, Sichtbarkeit „🔒 Nur ich“, Navy „Bearbeiten“, Sekundär „Freigabe ändern“ | `/progress/entries/[id]` |
| 4 | Erkenntnisse | „Deine Erkenntnisse“, Zeitraum-Dropdown „Letzte 4 Wochen“, Insight-Karten (steigend grün / fallend orange / stabil blau), Trendchart „Innere Ruhe – Trend“, Hinweis „Das sind persönliche Hinweise, keine Bewertungen.“, Navy „Mehr Details“ | `/progress/insights` |

### Tafel 09 – Benachrichtigungen, Aufgaben, Gespeichert, Downloads
| # | Screen | Inhalte / Funktionen | Route |
|---|---|---|---|
| 1 | Benachrichtigungen | Segment Alle/Ungelesen, Karten mit Icon, Text, relativer Zeit, Ungelesen-Punkt; Sekundär „Alle als gelesen markieren“ | `/notifications` |
| 2 | Meine Aufgaben | „Zugewiesen“, Filter Offen/Erledigt/Alle; Aufgabenkarten mit Fälligkeit (rot) oder „Optional“ (grün), Fortschritt %, „Von Frau Berger“ | `/tasks` |
| 3 | Gespeichert | „Gespeicherte Inhalte“, Segment Theorie/Übungen/Module, Karten mit Bild, Typ, Lesezeit, Merken | `/saved` |
| 4 | Downloads | „Offline verfügbar“, Speicheranzeige „48 MB von 500 MB“, Einträge mit Größe, Aktionen Löschen (rot)/Öffnen, „Nur über WLAN“-Schalter | `/downloads` |

### Tafel 10 – Profil (Tab: Profil)
| # | Screen | Inhalte / Funktionen | Route |
|---|---|---|---|
| 1 | Profil | Gold-Avatar mit Initialen, Name, @benutzername; Listenkarten Klasse, Programm 42 %, Meine Ziele (4 ausgewählt), Gespeichert, Downloads, Einstellungen | `/profile` |
| 2 | Meine Klasse | Klassenkarte (Schule, Trainerin), Programm + grünes „Zugang aktiv bis 31.07.2027“, Navy „Weiteren Code eingeben“ (QR-Icon), rot umrandet „Klasse verlassen“, Infobox | `/profile/class` |
| 3 | Datenschutz & Freigaben | Aktuelle Voreinstellung, Geteilte Einträge (2), Private Einträge (14), Zugriffsverlauf, Schalter „Nutzungsdaten anonym teilen“ (aus), „Face ID verwenden“, Navy „Freigaben verwalten“ | `/profile/privacy` |
| 4 | Einstellungen & Hilfe | Benachrichtigungen, Sprache (Deutsch), Darstellung, Barrierefreiheit, Hilfe & Kontakt, Datenschutzerklärung, Impressum, rot umrandet „Abmelden“, „Resonanz Valley App · Version 1.0“ | `/settings` |

## 3. Abgeleitetes Designsystem (gemessen)

### Farben (Pixelmessung aus den Tafeln)
| Token | Gemessen | Master-Prompt | Verwendung |
|---|---|---|---|
| `--gold` | #FAC32B / #FBC432 | #FCBC28 | Primär-Buttons, Logo, Wochenserie, Fortschrittspunkte |
| `--navy` | #003064 / #023264 | #003060 | Überschriften, Sekundär-Primär-Buttons, aktive Tabs, Auswahlkreise |
| `--navy-progress` | #09386F | #102F68 | Fortschrittsbalken |
| `--surface-page` | #F0F5F9 (mit Wellen) | #EDF4FA | Seitenhintergrund |
| `--surface-selected` | #E6EEF8 | #DCEAF7 | ausgewählte Radio-Karte |
| `--gold-tint` | #FCF7E8 | – | ausgewählte Ziel-Kachel, „Als Nächstes“-Badge |
| `--success-bg` | #DBF2E0 | #E3F2DF | „Gültiger Zugang“ |
| `--success` | #3B6B3D…#368A53 | #368A53 | Häkchen, „Optional“, Trend steigend |
| `--track` | #E1E4E9 | – | Fortschritts-Track |
| `--chip` | #EDEEF0 | – | inaktives Segment/Chip |
| `--accent-orange` | #F8733C | – | nur Insight „fallend“, Herz-Icon (sparsam) |
| `--danger` | rot (Text/Rahmen) | #C94C4C | Fälligkeit, „Klasse verlassen“, „Abmelden“, Löschen |

Die Master-Prompt-Palette stimmt mit der Vorlage überein und wird übernommen. Ergänzt werden Gold-Tint, Track, Chip und ein sparsames Orange für fallende Trends.

### Typografie
- Überschriften: fette, leicht kompakte Grotesk in Navy (z. B. „Klassencode eingeben“ ~28 px auf 390 px Breite). Kandidaten für Phase 2: **Roboto Condensed** (laut Prompt), Barlow Semi Condensed, Figtree. Entscheidung per Rendervergleich.
- Fließtext: Inter, 14–16 px, Navy/Grau-Blau.
- Workbook-Antworten: handschriftlich wirkende Schrift (Caveat-ähnlich) – optional, abschaltbar (Barrierefreiheit).

### Komponenten (aus der Vorlage)
Header (Logo links, Glocke/Zurück) · Bottom-Tab-Bar (5 Tabs, Linien-Icons, aktiv = gefülltes Navy-Icon + kurzer Navy-Strich oben) · Gold-Button (Radius ~12 px, optional Play-Icon) · Navy-Button · Sekundär-Outline · Destruktiv-Outline · Segmented Control · Filter-Chips · Radio-Karte · Auswahl-Kachel mit Gold-Häkchen · Listenkarte mit Chevron · Status-Badges · Segmentierter Schritt-Fortschritt · Linearer Fortschritt · Fortschrittsring Navy/Gold · Skala 1–5 · segmentierte Code-Eingabe · PIN-Feld · Textarea mit Zeichenzähler · Schalter · Kalender mit Ereignispunkten · Linienchart · Medienplayer (Video, Audio rund) · Atemkreis-Animation · Smiley-Skala · Leere Zustände.

### Formensprache
Karten weiß, Radius ~14–16 px, 1 px Rahmen #E4E8EE, sehr weicher Schatten. Großzügige Abstände (Seitenrand ~20 px). Illustrationen: Aquarell-Berge in Blau (School of Joy), London/Riesenrad (English), Strand/Palmen bei Sonnenuntergang (Mentaler Urlaub), Türkis-Grün-Wellen (Mentale Fitness).

## 4. Logo

Sichtbar: goldgelber Kreis mit weißem, stilisiertem „R“; Wortmarke „resonanz valley“ in Navy, darunter „GUNDL KUTSCHERA“ in Kapitälchen.
**Status: Originaldatei fehlt.** Die Mockup-Darstellung ist ein KI-Rendering und wird nicht als Logo verwendet. Bis zur Lieferung (SVG bevorzugt) wird ein klar als `PLATZHALTER` markiertes Logo verwendet (`public/brand/logo-placeholder.svg`).

## 5. Nicht in der Vorlage enthalten (Screens werden abgeleitet)

Lehrkräfte-Dashboard und gesamte Klassen-/Schülerverwaltung · Rollenauswahl „Wie möchtest du starten?“ · Login/Registrierung E-Mail · Ablefy-Verbindung · Produktfreischaltung mit Schaltern · Community · Nachrichten · Projekte · Eltern-Bereich · private Teilnehmer:innen · Hilfe & Support-Formular · Abmelde-Dialog · Chatbot · Veranstaltungen · Umfragen · gesamter Admin-/CMS-Bereich · Desktop-Layouts.

## 6. Abweichungen Vorlage ↔ Master-Prompt

Entscheidungen zu Schülerzugang, Teilen, Prozentring und Navigation sind freigegeben, siehe `PROJECT_STATUS.md`.

| Thema | Vorlage | Master-Prompt | Vorschlag |
|---|---|---|---|
| Schüler-Navigation | Heute · Programme · Wissen · Fortschritt · Profil | Übersicht · Community · Produkte · Auswertung · Profil | Vorlage übernehmen; Community über „Heute“ erreichbar machen |
| Schülerzugang | Klassencode + selbst gewählter Alias/Benutzername + PIN | persönlicher Zugang über Lehrkraft; Klassencode allein reicht nicht | Klassencode + **von der Lehrkraft freigegebener Beitritt** (siehe offene Entscheidungen) |
| Modulanzahl | „5 von 12 Modulen“ | 13 Module | CMS-gesteuert, Seed mit 13 Platzhaltermodulen |
| Check-in | 3 Schritte inkl. Sichtbarkeit | 2 Schritte | 3. Schritt nur bei „Jedes Mal entscheiden“ |
| Teilen mit Trainer | Option „Mit meinem Trainer teilen (automatisch)“ | Lehrkräfte ohne automatischen Zugriff | nur ausdrückliche Einzelfreigabe (offene Entscheidung) |
| „Deine Resonanz 72 %“ / „Wochenbalance“ | Prozentwert auf Startseite | keine Bewertung emotionaler Zustände | Wert aus Aktivität ableiten, nicht aus Stimmung (offene Entscheidung) |
| Wissen / Theorietexte, Aufgaben, Vorlesen | vorhanden | nicht erwähnt | wird zusätzlich gebaut (Tabellen `articles`, `topics`, `assignments`) |
| Face ID | Schalter | – | als WebAuthn/Passkey umsetzen (PWA kann Face ID nicht direkt) |
| „Nur über WLAN“ | Schalter | – | Network Information API ist auf iOS nicht verfügbar → Schalter nur anzeigen, wo erkennbar |
| Rolle „Trainer“ | „Trainer/Trainerin“, „Frau Berger“ | „Lehrkraft“ | Rolle `teacher`, Anzeigebezeichnung konfigurierbar (Lehrkraft/Trainer:in) |
