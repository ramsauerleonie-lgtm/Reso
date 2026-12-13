# PROJECT_STATUS – RESO | Resonanz Valley

**Aktuelle Phase:** 1 – Analyse (abgeschlossen, wartet auf Entscheidungen) · Stand 2026‑12‑13

## Abgeschlossen
- Designvorlage analysiert: `03 – Design – Reso.docx` mit 11 Tafeln / 44 Screens, alle visuell geprüft, Farben per Pixelmessung verifiziert.
- Zuordnung Tafel → Screen → Funktion → Route: `DESIGN_REFERENCE.md`.
- Architekturplan: `ARCHITECTURE.md`. Projektregeln: `CLAUDE.md`.
- Lokales Git-Repository angelegt (`main`), noch ohne Remote.

## Offen (Phasen 2–12)
Alle Funktionen des Master-Prompts. Nächste Phase: 2 – Designsystem.

## Abweichungen zur Erwartung
- Statt der 21-seitigen PDF wurde eine Word-Datei mit 11 Tafeln geliefert, die nur die Schüler:innen-Sicht zeigt. Für Lehrkräfte, Eltern, Admin, Community, Ablefy, Support, Abmelde-Dialog gibt es keine Vorlage.

## Entscheidungen, die eine Freigabe brauchen
1. **Schülerzugang:** Vorlage = Selbstregistrierung mit Klassencode + Alias/PIN; Prompt = persönlicher Zugang über Lehrkraft. Vorschlag: Klassencode + Lehrkraft bestätigt jeden Beitritt (Konto bis dahin `pending`); persönliche Einmalcodes zusätzlich möglich.
2. **Teilen mit Trainer:** Vorlage bietet „automatisch mit Trainer teilen“. Vorschlag: nur „Jedes Mal entscheiden“ und „Immer privat“; Teilen immer pro Eintrag.
3. **„Deine Resonanz 72 %“ / „Wochenbalance“:** Vorschlag: aus Lernaktivität berechnen (keine Stimmungswerte), oder ganz weglassen.
4. **Schüler-Navigation:** Vorlage (Heute · Programme · Wissen · Fortschritt · Profil) statt Prompt (Übersicht · Community · Produkte · Auswertung · Profil). Vorschlag: Vorlage; Community über „Heute“.
5. **Modulanzahl School of Joy:** 12 (Vorlage) oder 13 (Prompt).

## Fehlende Materialien / Zugangsdaten
- Originallogo (SVG) – Platzhalter in Verwendung.
- Vollständige 21-seitige PDF bzw. Designs für Nicht-Schüler-Rollen (falls vorhanden).
- Offizielle Modultitel 5–13 und alle Lerninhalte, Medien, Workbooks.
- Supabase-Projekt (URL, anon key, service role key) oder Freigabe für lokale Entwicklung ohne gehostetes Projekt.
- Ablefy-Zugang + offizielle API-/Webhook-Dokumentation.
- E-Mail-Versand (SMTP/Provider), optional KI-Provider.
- Rechtstexte: Impressum, Datenschutzerklärung, AV-Verträge.
- GitHub-Repository als dauerhafter Speicherort (Container ist vergänglich).

## Bekannte Fehler
– (noch kein Code)

## Sicherheitsprüfungen
– (ab Phase 3)

## Nächste Schritte
Nach Klärung der Entscheidungen: Phase 2 – Next.js-Grundgerüst, Tokens, Komponenten, Navigation; Screenshot-Vergleich mit Tafeln 01–03.
