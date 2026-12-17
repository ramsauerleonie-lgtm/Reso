# RESO auf dem eigenen Computer ausprobieren (Testumgebung)

Die App läuft lokal im Browser und ist mit dem **Supabase-Testprojekt** verbunden. Dort gibt es nur fiktive, als `[TEST]` bzw. `[DEMO]` gekennzeichnete Konten und Daten. Nichts davon ist öffentlich erreichbar außer über Ihren eigenen Computer.

## Einmalig einrichten (Windows)

1. **Node.js 22** installieren: https://nodejs.org → „LTS“ herunterladen und installieren (oder in PowerShell: `winget install OpenJS.NodeJS.LTS`).
2. **Code holen:** auf GitHub im Repository `reso` → grüner Knopf **Code → Download ZIP**, entpacken nach `C:\RESO` (nicht in OneDrive). Oder mit Git: `git clone https://github.com/ramsauerleonie-lgtm/reso C:\RESO`.
3. In `C:\RESO` eine Datei **`.env.local`** mit drei Zeilen anlegen – Werte aus Supabase → Projekt *Reso* → **Project Settings → API** (bzw. *API Keys*, Reiter „Legacy“):
   ```
   NEXT_PUBLIC_SUPABASE_URL=https://<projekt-ref>.supabase.co
   NEXT_PUBLIC_SUPABASE_ANON_KEY=<anon public>
   SUPABASE_SERVICE_ROLE_KEY=<service_role secret>
   ```
   Der `service_role`-Schlüssel ist geheim: nur in diese Datei, nie in Chats, E-Mails oder auf GitHub.
4. In PowerShell im Ordner `C:\RESO`:
   ```
   npm ci
   npm run testenv:prepare
   npm run build
   npm run start
   ```
   `testenv:prepare` prüft, dass es das Testprojekt ist, ergänzt die übrigen Geheimnisse in `.env.local`, setzt neue Passwörter für die Testkonten und schreibt die Zugangsdaten nach **`TESTZUGANG.txt`**.
5. Im Browser **http://localhost:3000** öffnen und mit den Konten aus `TESTZUGANG.txt` anmelden (Erwachsene: E-Mail + Passwort; Schüler:innen: „Als Schüler:in anmelden“, Benutzername + PIN).

## Später wieder starten

In PowerShell im Ordner `C:\RESO`: `npm run start` → http://localhost:3000. Nach einem Code-Update zuerst `npm ci` und `npm run build`.

## Demo-Zugang einschalten

1. Supabase → **SQL Editor**: Inhalt von `supabase/migrations/20261217000100_demo_access.sql` einfügen → **Run**.
2. Danach ebenso den Inhalt von `supabase/demo.sql` → **Run**.
3. In `.env.local` muss `DEMO_ACCESS_ENABLED=true` stehen (`npm run testenv:prepare` ergänzt das).
4. `npm ci`, `npm run build`, `npm run start` → Startseite → **Demo-Konto testen**.

Die Demo-Konten sind danach nur noch zum Ansehen. Zum Ausprobieren mit Speichern die `[TEST]`-Konten verwenden.

## Hinweise

- E-Mails (Registrierung, Passwort vergessen) laufen im Testprojekt über den eingebauten Supabase-Versand mit sehr niedrigem Limit; zum Ausprobieren die vorbereiteten Konten verwenden.
- Medien der Demo-Inhalte sind Platzhalter (keine echten Videos/Audios hinterlegt).
- `npm run testenv:prepare` kann jederzeit erneut laufen (neues Passwort für die Testkonten).
- Nie mit einem Produktivprojekt verwenden – das Skript bricht ab, wenn die QA-Testschule fehlt.
