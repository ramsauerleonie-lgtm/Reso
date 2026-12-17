# DESIGN_SYSTEM – RESO | Resonanz Valley

> Phase 2. Grundlage: `DESIGN_REFERENCE.md` (Analyse der Tafeln). Live-Übersicht: `/de/design-system` (nur Entwicklung oder `ENABLE_DESIGN_SYSTEM=true`).

## 1. Architektur

| Ebene | Datei | Regel |
|---|---|---|
| Tokens | `src/styles/tokens.css` | Einzige Quelle für Farben, Typografie, Abstände, Radien, Schatten. Light in `:root`, Dark in `.dark`. |
| Tailwind-Aliase | `src/app/globals.css` (`@theme inline`) | Utilities wie `bg-primary`, `text-foreground`, `text-h1`, `shadow-card` verweisen nur auf Tokens. |
| Komponenten | `src/components/ui/*` | shadcn-Muster (Radix + cva + `cn`), vollständig auf RESO-Tokens umgestylt. |
| Layout | `src/components/layout/*` | App-Shell, Bottom-Tabs, Sidebar, Header, Theme. |
| Illustrationen | `src/components/illustrations/scenes.tsx` | SVG-Szenen je Programmthema, Platzhalter bis zu echten CMS-Covern. |
| Lernbausteine | `src/components/learning/*` | Modulkarte, Programmkarte. |

Keine Hex-Werte in Komponenten. Neue Farben immer zuerst als Token.

## 2. Farben

| Token | Light | Dark | Verwendung |
|---|---|---|---|
| `--primary` | Gold #FCBC28 | Gold | Primär-Buttons (Anmeldung, Codes, Aktivierung, Verwaltung speichern) |
| `--primary-foreground` | Navy #003060 | #0A1A33 | Text auf Gold (nie Weiß: 1,7:1) |
| `--accent` | Navy #003060 | #DCEAF7 | Lern-Buttons, aktive Tabs, Auswahl |
| `--foreground` | Navy | #F1F5FA | Überschriften |
| `--foreground-body` (`text-body`) | #23406A | #D5DFEB | Fließtext |
| `--foreground-muted` (`text-muted`) | #5A6B84 | #A2B2C7 | Metadaten, Hinweise, Platzhalter |
| `--foreground-subtle` | #7D8AA0 | – | **nur dekorativ**, nie für Text (3,5:1) |
| `--success` | #2C7344 | #6CC08A | Erfolgstext |
| `--success-fill` | #368A53 (Markengrün) | #4FA86F | Flächen/Icons (Markengrün als Text nur 4,3:1) |
| `--danger` | #B83E3E (Phase 3: von #C94C4C abgedunkelt, damit Fehlertext auf `--danger-surface` ≥ 4,5:1 erreicht) | #EF8A8A | Fehler, destruktive Aktionen |
| `--border` / `--border-strong` | #E2E8F0 / #C9D3E0 | – | Karten, Trenner (dekorativ) |
| `--border-input` | #7D8BA2 | #5F7EA8 | Formularrahmen, Checkbox, Radio, Switch aus (≥ 3:1, WCAG 1.4.11) |
| `--ring-track` / `--ring-progress` | Gold / Navy | #6B5317 / #DCEAF7 | Fortschrittsring |

Alle Paare werden in `tests/unit/contrast.test.ts` gegen WCAG 2.2 AA geprüft (Text ≥ 4,5:1, UI-Grenzen ≥ 3:1), in beiden Modi.

**Abweichungen von der Vorlage aus Barrierefreiheitsgründen:**
- Weiße Häkchen auf Gold (Wochenserie, Ziel-Kacheln) → Navy-Häkchen.
- Weißer Text auf Gold („Speichern und beenden“, Tafel 07) → Navy-Text.
- Formularrahmen etwas dunkler als in den Mockups.

## 3. Typografie

**Roboto Variable** für Überschriften und Text (Messung: Breite und Form decken sich mit der Vorlage; Roboto Condensed ist zu schmal, Inter zu breit; Vergleich unter `docs/design/font-comparison-roboto.png`). Lokal gebündelt über `@fontsource-variable/roboto`, also keine Anfragen an Google Fonts (DSGVO).
**Caveat Variable** ausschließlich für Workbook-Antworten (`handwriting`), abschaltbar über `data-hand-font="off"`.

| Utility | Größe | Einsatz |
|---|---|---|
| `text-display` | 34 px | Startseite |
| `text-h1` | 30 px (34 px ab lg) | Seitentitel |
| `text-h2` | 20 px | Abschnitte, Dialogtitel |
| `text-h3` | 17 px | Kartentitel |
| `text-lead` | 18 px | Untertitel |
| `text-base` | 16 px | Fließtext, Buttons |
| `text-small` | 14 px | Sekundärtext, Labels |
| `text-caption` | 12 px | Meta, Badges |

Wichtig: `text-body` ist **eine Farbe**, keine Größe (Fließtextgröße = `text-base`). `tests/unit/theme-tokens.test.ts` verhindert, dass ein Name gleichzeitig Farbe und Größe ist.

## 4. Komponenten

| Komponente | Datei | Vorlage |
|---|---|---|
| Button (`primary`, `accent`, `secondary`, `destructive`, `ghost`, `link`; `lg/md/sm/icon`; `loading`) | `ui/button.tsx` | alle Tafeln |
| Card | `ui/card.tsx` | alle |
| Badge (`success`, `next`, `neutral`, `info`, `danger`, `outline`) | `ui/badge.tsx` | 01 #3, 05 #1 |
| IconTile | `ui/icon-tile.tsx` | 03, 09 |
| TextField, SecretField (Auge-Toggle), TextAreaField (Zähler, Handschrift) | `ui/field.tsx` | 01 #4, 03 #2, 05 #4 |
| CodeInput (segmentiert, ein echtes Eingabefeld) | `ui/code-input.tsx` | 01 #2 |
| Checkbox, Switch | `ui/checkbox.tsx`, `ui/switch.tsx` | 02 #1, 05 #3, 10 #3 |
| RadioCardGroup (`dot` / `check`) | `ui/radio-card.tsx` | 02 #2, 03 #4 |
| SelectTiles (max. n) | `ui/select-tiles.tsx` | 02 #3 |
| ScaleRating 1–5 (freiwillig, nichts vorausgewählt) | `ui/scale-rating.tsx` | 03 #2 |
| Segmented, ChipGroup | `ui/segmented.tsx` | 04, 06, 07, 09 |
| Progress, StepProgress, ProgressRing | `ui/progress*.tsx` | 02, 03, 04, 08 |
| ListGroup / ListRowContent | `ui/list-row.tsx` | 10 |
| Dialog (mobil Bottom-Sheet), ConfirmDialog | `ui/dialog.tsx` | Abmelden, Löschen |
| Toast | `ui/toast.tsx` | Erfolgsmeldungen |
| Skeleton, Spinner, EmptyState, Avatar, SectionHeader | `ui/*` | – |
| ModuleCard, ProgramCard | `learning/*` | 04 #1, #2, #4 |

## 5. Navigation

- Konfiguration: `src/components/layout/nav-config.ts` (fünf Ziele je Rolle, Zusatzziele für die Desktop-Sidebar).
- **Mobil (< 1024 px):** sticky Header (Logo, Glocke, Avatar) und fixe Bottom-Tab-Bar mit Safe-Area-Abstand. Aktiver Tab: Navy, gefülltes Icon, Navy-Strich oben (Vorlage) und ein kleiner Goldpunkt (der „dezente gelbe Akzent“ aus dem Master-Prompt). Kein Hamburger-Menü.
- **Desktop (≥ 1024 px):** permanente Sidebar mit Logo, denselben fünf Zielen, Benachrichtigungen (mit Zähler), Einstellungen, Hilfe & Support, Profil und Abmelden. Aktiv: heller Hintergrund und goldene Kante.
- „Zum Inhalt springen“-Link, `aria-current="page"`, Navigationsbereiche mit Namen.
- Abmelden immer mit Bestätigungsdialog. Ab Phase 3 muss danach hart navigiert werden, damit durch `<Activity>` versteckte Seiten mit persönlichen Daten verworfen werden.

## 6. Darstellung & Barrierefreiheit

- Light/Dark/System: `ThemeProvider` + Inline-Skript im `<head>` (`theme-script.ts`), kein Aufblitzen. Speicherung nur lokal (`localStorage`).
- Vorbereitet: `data-text-size="large"` (112,5 %), `data-hand-font="off"`. Die Einstellungsoberfläche folgt in Phase 6.
- `prefers-reduced-motion` schaltet Animationen ab.
- Touch-Ziele ≥ 44 px (Buttons `md`/`lg`, Tabs, Icon-Buttons). `sm`-Buttons (36 px) nur auf Desktop-Tabellen.
- Automatisiert geprüft: axe (WCAG 2.0/2.1/2.2 A+AA) auf allen Phase-2-Seiten, light und dark, mobil und Desktop.

## 7. Illustrationen

SVG-Szenen: `mountains` (School of Joy DE, mit Sonnen-/Logo-Kreis zentral oder rechts), `london` (School of Joy EN), `beach` (Mentaler Urlaub), `teal` (Mentale Fitness). Das CMS speichert pro Programm einen `color_theme`-Schlüssel; echte Coverbilder ersetzen die Szenen, sobald sie hochgeladen sind.

## 8. Logo

`src/components/brand/logo.tsx` zeigt das Originallogo (PNG aus `public/brand/`, Quelle `docs/design/logo/`; nur der weiße Hintergrund wurde entfernt). Im Dark Mode steht es auf weißer Fläche, weil der blaue Schriftzug nicht umgefärbt wird. Eine SVG-Fassung wäre für große Darstellungen besser.
