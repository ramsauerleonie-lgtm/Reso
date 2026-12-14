# DEPLOYMENT – RESO | Resonanz Valley

Installations-, Betriebs- und Backup-Anleitung. **Kein produktives Deployment ohne ausdrückliche Freigabe.**
Einsatz laut Auftraggeberin: nur unternehmensintern, keine öffentliche Veröffentlichung. Die App ist trotzdem so abgesichert, als wäre sie öffentlich erreichbar.

Weitere Dokumente: Projektregeln `CLAUDE.md`, Datenbank `DATABASE.md`, Sicherheit `SECURITY.md`, Datenschutz `PRIVACY.md`, Administration `ADMIN_GUIDE.md`, Tests `TESTING.md`.

---

## 1. Aufbau

| Baustein | Aufgabe | Hinweise |
|---|---|---|
| **Next.js-App** (Node.js 22) | Oberfläche, Server Actions, API-Routen, Zeitplan-Routen | Variante A: Vercel · Variante B: eigener Container (`Dockerfile`) |
| **Supabase** (Region EU) | PostgreSQL mit RLS, Auth, Storage (privat) | Ein Projekt je Umgebung (Test, Produktion) |
| **Zeitplan** | ruft `/api/cron/{dispatch,scheduled,cleanup}` auf | Vercel Cron, System-Cron oder Supabase `pg_cron` + `pg_net` |
| optional **SMTP** | App-E-Mails an Erwachsene (Opt-in) | Anbieter mit EU-Verarbeitung + AV-Vertrag |
| optional **Web-Push** | inhaltsleere Push-Hinweise | VAPID-Schlüsselpaar |
| optional **KI** | Assistent/Moderationshinweise, standardmäßig aus | erst nach AV-Vertrag und Freigabe |

**Welche Variante?** Das ist eine Entscheidung zu Kosten und Datenschutz und wird vor dem Deployment getroffen:
- **A – Vercel + Supabase Cloud:** wenig Betriebsaufwand, Funktionen in EU-Region (`fra1`) einstellbar; Zeitpläne über Vercel Cron (Häufigkeit je nach Tarif begrenzt – vorher prüfen).
- **B – eigener Server/Container + Supabase Cloud:** volle Kontrolle (z. B. Unternehmensserver oder EU-Cloud), Zeitpläne per System-Cron; Updates, TLS, Monitoring in eigener Verantwortung.

Zusätzlich zu prüfen: AV-Verträge mit allen Anbietern, Speicherorte (EU), Tarife (Backups, Dateigrößen-Limit, Cron-Häufigkeit).

---

## 2. Installation (Erstinbetriebnahme)

### 2.1 Supabase-Projekt
1. Projekt in einer **EU-Region** anlegen. Datenbank-Passwort im Passwort-Tresor der Organisation ablegen.
2. Migrationen einspielen – **ohne `seed.sql`** (enthält nur fiktive Entwicklungsdaten):
   ```bash
   npx supabase login
   npx supabase link --project-ref <projekt-ref>
   npx supabase db push          # spielt supabase/migrations/* ein, keine Seeds
   # vorher im TESTprojekt: Sicherheitstests direkt in Supabase (rollt alles zurück, nicht gegen Produktion mit echten Daten):
   SUPABASE_PROJECT_REF=<ref> SUPABASE_ACCESS_TOKEN=<sbp_…> npm run db:test:remote
   ```
   Programme, Produkte, Rollen und Rechte legen die Migrationen selbst an.
3. **Auth** (Dashboard → Authentication):
   - *Site URL*: `https://<domain>`; *Redirect URLs*: `https://<domain>/de/auth/callback`, `https://<domain>/en/auth/callback`.
   - E-Mail-Bestätigung **an**, Mindestlänge Passwort **10**. Registrierung (Sign-ups) an – Erwachsene registrieren sich selbst, Rollen vergibt die App.
   - Eigener SMTP-Versand für Auth-E-Mails (Bestätigung, Passwort vergessen) einrichten; der eingebaute Versand ist nur für Tests gedacht.
   - E-Mail-Vorlagen auf Deutsch anpassen (Texte durch die Organisation, keine Werbung).
   - Schülerkonten nutzen intern Adressen unter `students.reso.invalid`; sie bekommen nie E-Mails.
4. **Storage**: Die Buckets legen die Migrationen privat an. Unter *Storage → Settings* das globale Dateigrößen-Limit auf **≥ 2 GB** setzen (sonst gilt das kleinere Limit für Videos, siehe `ADMIN_GUIDE.md`).
5. **API-Schlüssel** notieren (*Project Settings → API*): URL, anon/publishable key, service_role key.

### 2.2 Geheimnisse erzeugen
```bash
openssl rand -base64 48                    # APP_SECRET
openssl rand -base64 48                    # STUDENT_PASSWORD_PEPPER   – nie rotieren
openssl rand -base64 48                    # CRON_SECRET
echo "k1:$(openssl rand -base64 32)"       # PRIVATE_CONTENT_KEYS      – nie verlieren
npx web-push generate-vapid-keys           # optional: VAPID-Schlüsselpaar
```
`STUDENT_PASSWORD_PEPPER` und `PRIVATE_CONTENT_KEYS` sind **unersetzlich**: ohne Pepper können sich Schüler:innen nicht mehr anmelden, ohne Schlüssel sind Check-in- und Reflexionstexte verloren. Beide zusätzlich offline und getrennt vom Backup sichern (siehe §5).

### 2.3 Konfiguration prüfen
Alle Werte laut `.env.example` in die Umgebung der Plattform bzw. eine nicht eingecheckte Datei `.env.production` eintragen, dann:
```bash
npm run check:env -- .env.production
```
Die Prüfung zeigt nur Namen, nie Werte. Fehler (fehlende/zu kurze Geheimnisse, http statt https, Testwerte, `PURCHASE_TEST_MODE=true`, Geheimnisse mit `NEXT_PUBLIC_`) müssen behoben sein.

### 2.4 App bereitstellen

**Variante A – Vercel**
1. Repository verbinden (Framework: Next.js, Build `npm run build`, Node 22).
2. Umgebungsvariablen für *Production* eintragen (Geheimnisse nie für *Preview* mit Produktionsdaten).
3. Region der Funktionen auf `fra1` (Frankfurt) setzen.
4. Zeitpläne: `vercel.json` anlegen – Beispiel (Häufigkeit an den Tarif anpassen):
   ```json
   {
     "regions": ["fra1"],
     "crons": [
       { "path": "/api/cron/dispatch", "schedule": "*/10 * * * *" },
       { "path": "/api/cron/scheduled", "schedule": "5 * * * *" },
       { "path": "/api/cron/cleanup", "schedule": "30 2 * * *" }
     ]
   }
   ```
   Vercel sendet bei gesetztem `CRON_SECRET` automatisch `Authorization: Bearer <CRON_SECRET>`.

**Variante B – Container**
```bash
docker build \
  --build-arg NEXT_PUBLIC_SITE_URL=https://<domain> \
  --build-arg NEXT_PUBLIC_SUPABASE_URL=https://<projekt>.supabase.co \
  --build-arg NEXT_PUBLIC_SUPABASE_ANON_KEY=<anon-key> \
  --build-arg NEXT_PUBLIC_VAPID_PUBLIC_KEY=<vapid-public-key> \
  -t reso:<version> .
docker run -d --name reso --restart unless-stopped --env-file .env.production -p 127.0.0.1:3000:3000 reso:<version>
```
- Öffentliche Werte (`NEXT_PUBLIC_*`) werden beim Bauen eingesetzt; Geheimnisse **nur** zur Laufzeit (`--env-file`), nie als Build-Argument.
- Davor einen Reverse-Proxy mit TLS (z. B. Caddy, nginx) betreiben; nur HTTPS. Der Container läuft ohne Root-Rechte und hat einen Healthcheck.
- Der Proxy muss `X-Forwarded-For` **selbst setzen bzw. überschreiben** (nicht vom Browser übernehmen) – die Rate-Limits (Anmeldung, Codes) hängen daran. nginx: `proxy_set_header X-Forwarded-For $remote_addr;` · Caddy setzt den Header standardmäßig korrekt.
- Ohne Docker: `NEXT_OUTPUT=standalone npm run build`, dann `.next/static` nach `.next/standalone/.next/static` und `public` nach `.next/standalone/public` kopieren und `node .next/standalone/server.js` starten.
- Zeitpläne per System-Cron, z. B. `/etc/cron.d/reso` (Datei nur für root lesbar):
  ```cron
  */10 * * * * root curl -fsS -m 60 -H "Authorization: Bearer <CRON_SECRET>" https://<domain>/api/cron/dispatch  >/dev/null
  5 * * * *    root curl -fsS -m 120 -H "Authorization: Bearer <CRON_SECRET>" https://<domain>/api/cron/scheduled >/dev/null
  30 2 * * *   root curl -fsS -m 300 -H "Authorization: Bearer <CRON_SECRET>" https://<domain>/api/cron/cleanup   >/dev/null
  ```

### 2.5 Ersten Super-Admin einrichten
1. Die Person registriert sich unter `https://<domain>/de/register` und bestätigt die E-Mail.
2. Einmalig im SQL-Editor des Supabase-Projekts die Rolle vergeben (Befehl in `DATABASE.md` → „Ersten Super-Admin einrichten“).
3. Alle weiteren Rollen vergibt der Super-Admin in der App (`/admin/users`); jede Vergabe wird protokolliert.

### 2.6 Abnahme nach der Installation
- [ ] `https://<domain>/de` lädt, Zertifikat gültig, `http://` leitet auf `https://` um (Proxy/Plattform).
- [ ] Registrierung → Bestätigungs-E-Mail kommt an → Anmeldung → Rollenaktivierung funktioniert.
- [ ] Super-Admin: Schule anlegen, Lizenz zuweisen; Lehrkraft: Klasse anlegen, Code erzeugen.
- [ ] Schüler:in: Beitritt mit Klassencode, Bestätigung durch die Lehrkraft, Anmeldung mit Benutzername + PIN.
- [ ] Check-in mit Notiz speichern (prüft `PRIVATE_CONTENT_KEYS`); Lehrkraft sieht ihn nicht.
- [ ] Medien-Upload im CMS (prüft Storage + Limit), Wiedergabe als Lernende:r.
- [ ] `curl -i https://<domain>/api/cron/cleanup` ohne Geheimnis → **401**; mit Geheimnis → 200.
- [ ] Optional E-Mail/Push: `/admin/integrations` zeigt die Kanäle als eingerichtet; ein Testkonto (erwachsen) aktiviert sie unter `/settings/notifications` und erhält nach einem Auslöser (z. B. neue Nachricht) E-Mail bzw. Push.
- [ ] App auf einem iPhone und einem Android-Gerät installieren (`/settings` → „App installieren“), Start aus dem Home-Bildschirm.
- [ ] Ohne Netz zeigt die installierte App die Offline-Seite, keine Inhalte.
- [ ] Antwort-Header: `X-Robots-Tag: noindex`, `Strict-Transport-Security`, `Content-Security-Policy: frame-ancestors 'none'…`.

---

## 3. PWA (installierbare App)

- **Manifest** `/manifest.webmanifest` (Name, Farben, Start `/home` → Startbereich der Rolle), Icons unter `public/icons/` – **aus dem Logo-Platzhalter erzeugt**. Sobald das Originallogo vorliegt: in `scripts/pwa/icons.mjs` einsetzen und `npm run icons` ausführen.
- **Service Worker** `public/sw.js` (nur im Produktions-Build registriert), zugleich für Push:
  - speichert **nur** öffentliche Programmdateien (`/_next/static/…`), Icons und die Offline-Seite;
  - speichert **nie** Seiten, Daten, `/api`, Medien, Dateien oder Benachrichtigungen – ohne Netz erscheint `public/offline.html`;
  - neue Fassungen werden nach einem Deployment erkannt; die App zeigt „Neue Version verfügbar – Aktualisieren“ und lädt erst nach Bestätigung neu.
- Bei Änderungen an `public/sw.js` die Konstante `VERSION` erhöhen (alte Zwischenspeicher werden dann gelöscht).
- Offline-Lerninhalte sind bewusst **nicht** freigeschaltet (offene Entscheidung, siehe `PROJECT_STATUS.md`).
- Test: `npm run test:pwa -- --trace off` (Produktions-Build, prüft Zwischenspeicher und Offline-Seite).

---

## 4. Updates und Rückfall

**Ablauf je Version**
1. Lokal bzw. in der Testumgebung: `npm run lint && npm run typecheck && npm test && npm run db:test && npm run test:e2e -- --trace off && npm run build`.
2. Backup prüfen (letzte erfolgreiche Sicherung ≤ 24 h, siehe §5).
3. **Zuerst Migrationen** (`npx supabase db push` gegen das Testprojekt, dann Produktion). Migrationen sind so geschrieben, dass die laufende alte App-Fassung weiter funktioniert (nur hinzufügen; Entfernen erst in einer späteren Version).
4. **Dann die App** deployen. Geöffnete Apps zeigen den Aktualisierungshinweis.
5. Abnahme-Stichprobe aus §2.6 (Anmeldung, Check-in, Klassenansicht).

**Rückfall**
- App: vorherige Fassung erneut bereitstellen (Vercel: „Instant Rollback“; Container: vorheriges Image-Tag starten).
- Datenbank: Migrationen nicht „rückwärts“ ausführen. Fehler mit einer neuen, korrigierenden Migration beheben; nur bei Datenverlust Wiederherstellung aus dem Backup (§5.3).

---

## 5. Backup-Strategie

### 5.1 Was gesichert wird

| Bestand | Wie | Häufigkeit / Aufbewahrung (Vorschlag) |
|---|---|---|
| Datenbank (alle Schemas inkl. `auth`, `private`) | Supabase-Backups des Tarifs; zusätzlich eigener verschlüsselter Dump | täglich; 30 Tage tägliche, 12 Monate monatliche Stände |
| Point-in-Time-Recovery | Supabase PITR (kostenpflichtige Erweiterung) | empfohlen bei echtem Betrieb mit Schulen |
| Storage (Medien, Support-Anhänge) | Abgleich der Buckets in einen EU-Speicher der Organisation | täglich; Medien wie Datenbank, Support-Anhänge löschen sich nach 90 Tagen ohnehin |
| Geheimnisse (`PRIVATE_CONTENT_KEYS`, `STUDENT_PASSWORD_PEPPER`, `APP_SECRET`, `CRON_SECRET`, DB-Passwort) | Passwort-Tresor der Organisation + versiegelte Offline-Kopie | bei jeder Änderung |
| Code und Konfiguration | Git-Repository (ohne Geheimnisse) | jede Änderung |

Welche Backups der gewählte Supabase-Tarif enthält (Häufigkeit, Dauer, PITR), vor dem Start auf der Tarifseite prüfen; die Werte oben sind Vorschläge und mit der Organisation abzustimmen (Löschpflichten beachten: ein Backup darf gelöschte Daten nicht unbegrenzt aufbewahren).

### 5.2 Eigener Datenbank-Dump
Auf einem gesicherten Rechner/Server der Organisation (nicht auf dem App-Server):
```bash
# Verbindungszeichenfolge: Supabase → Project Settings → Database (Session-Pooler oder direkt)
export PGURL='postgresql://postgres.<ref>:<passwort>@<host>:5432/postgres'
stamp=$(date +%F)
pg_dump "$PGURL" --format=custom --no-owner --no-privileges \
  --schema=public --schema=private --schema=auth --schema=storage \
  --file="reso-$stamp.dump"
# verschlüsseln (Schlüssel/Passphrase NICHT neben dem Backup ablegen)
gpg --symmetric --cipher-algo AES256 "reso-$stamp.dump" && shred -u "reso-$stamp.dump"
```
- Der Dump enthält personenbezogene Daten von Kindern. Freitexte (Check-ins, Reflexionen) sind zusätzlich mit `PRIVATE_CONTENT_KEYS` verschlüsselt – der Schlüssel gehört deshalb **nie** zum Backup.
- Speicherung nur in der EU, Zugriff nur für benannte Personen, Zugriffe protokollieren.
- `pg_dump` in der Hauptversion der Supabase-Datenbank (oder neuer) verwenden.

### 5.3 Wiederherstellung
1. Neues Supabase-Projekt (EU) anlegen oder PITR/Tagesbackup im bestehenden Projekt auslösen (bevorzugt, da Auth/Storage konsistent bleiben).
2. Bei eigenem Dump (Notfall, z. B. Projekt nicht mehr verfügbar): entschlüsseln und nach der aktuellen Supabase-Anleitung zur Wiederherstellung aus einem `pg_dump` einspielen (Schemas `auth` und `storage` gehören Supabase – Rechte und Reihenfolge dort beachten). Das genaue Vorgehen in der Wiederherstellungsprobe (§5.4) erproben und hier ergänzen.
3. Storage-Dateien zurückspielen (gleiche Pfade).
4. App mit **denselben** `PRIVATE_CONTENT_KEYS` und `STUDENT_PASSWORD_PEPPER` starten; Supabase-URL/Schlüssel anpassen, falls neues Projekt.
5. Abnahme-Stichprobe aus §2.6.

### 5.4 Wiederherstellungsprobe
Mindestens **halbjährlich** und nach größeren Änderungen in ein getrenntes Testprojekt wiederherstellen und §2.6 durchgehen. Ergebnis (Datum, Dauer, Probleme) dokumentieren. Ein Backup ohne erfolgreiche Probe gilt als ungeprüft.

---

## 6. Betrieb

- **Überwachung:** Erreichbarkeit von `/de` (z. B. alle 5 Min.), Fehlerlogs der Plattform, Supabase-Auslastung, Zeitplan-Läufe (Status in `/admin/integrations`).
- **Logs** enthalten keine Freitexte; IP-Adressen werden für Rate-Limits nur gehasht gespeichert. Plattform-Logs (Vercel/Proxy) nach Vorgabe der Organisation kurz halten.
- **Geheimnisse rotieren:** `APP_SECRET`, `CRON_SECRET`, SMTP/VAPID/KI jederzeit möglich (Plattform aktualisieren, neu starten). `PRIVATE_CONTENT_KEYS`: neuen Schlüssel **vorne** ergänzen (`k2:…,k1:…`), alte nie entfernen, solange Texte damit verschlüsselt sind. `STUDENT_PASSWORD_PEPPER`: **nicht** rotieren.
- **Abhängigkeiten:** monatlich `npm outdated` / `npm audit`, Sicherheitsupdates zeitnah über den Update-Ablauf (§4).

## 7. Nie in Produktion
- `supabase/seed.sql` (fiktive Demo-Entwicklungsdaten) und `scripts/local-stack/fixtures.sql`.
- Den lokalen QA-Stack `scripts/local-stack/` (feste Test-Schlüssel).
- `PURCHASE_TEST_MODE=true`, `ENABLE_DESIGN_SYSTEM=true`, `NEXT_PUBLIC_ENABLE_SW`.
- Geheimnisse in Git, im Image, in Build-Argumenten oder mit `NEXT_PUBLIC_`-Präfix.
