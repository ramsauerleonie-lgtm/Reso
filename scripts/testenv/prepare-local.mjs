// Bereitet RESO zum Ausprobieren auf dem eigenen Computer vor – verbunden mit dem
// Supabase-TESTprojekt (nur fiktive [TEST]/[DEMO]-Konten). NIE gegen Produktion.
//
//   1. In .env.local die drei Werte aus Supabase eintragen (Project Settings → API):
//        NEXT_PUBLIC_SUPABASE_URL=https://<ref>.supabase.co
//        NEXT_PUBLIC_SUPABASE_ANON_KEY=…
//        SUPABASE_SERVICE_ROLE_KEY=…
//   2. npm run testenv:prepare
//
// Das Skript
//   * prüft, dass es wirklich das Testprojekt ist (QA-Testschule vorhanden),
//   * ergänzt fehlende Geheimnisse in .env.local (zufällig erzeugt, nur lokal),
//   * setzt für die fiktiven Test- und Demo-Konten ein neues Passwort bzw. die
//     Schüler-Anmeldung (PIN 482916) passend zum lokalen Pepper,
//   * schreibt die Zugangsdaten nach TESTZUGANG.txt (nicht eingecheckt).
// Werte werden nie auf der Konsole ausgegeben.
import { createHmac, randomBytes, randomInt } from "node:crypto";
import { existsSync, readFileSync, writeFileSync } from "node:fs";
import { createClient } from "@supabase/supabase-js";

const ENV_FILE = ".env.local";
const OUT_FILE = "TESTZUGANG.txt";
const PIN = "482916";
// Nur diese festen IDs aus supabase/seed.sql und scripts/local-stack/fixtures.sql werden geändert.
const TEST_ID = /^00000000-0000-4000-a000-0000000000[0-9a-f]{2}$/;
const TEST_EMAIL = /@(qa\.reso\.invalid|demo\.reso\.invalid|students\.reso\.invalid)$/;

function fail(msg) {
  console.error(`✗ ${msg}`);
  process.exit(1);
}

if (!existsSync(ENV_FILE)) fail(`${ENV_FILE} fehlt – bitte zuerst die drei Supabase-Werte eintragen.`);
const lines = readFileSync(ENV_FILE, "utf8").split(/\r?\n/);
const env = Object.fromEntries(
  lines
    .filter((l) => /^[A-Z0-9_]+=/.test(l))
    .map((l) => [l.slice(0, l.indexOf("=")), l.slice(l.indexOf("=") + 1).trim()]),
);
for (const k of ["NEXT_PUBLIC_SUPABASE_URL", "NEXT_PUBLIC_SUPABASE_ANON_KEY", "SUPABASE_SERVICE_ROLE_KEY"]) {
  if (!env[k]) fail(`${k} fehlt in ${ENV_FILE}.`);
}
if (!/^https:\/\/[a-z0-9]+\.supabase\.co$/.test(env.NEXT_PUBLIC_SUPABASE_URL)) {
  fail("NEXT_PUBLIC_SUPABASE_URL muss die Form https://<ref>.supabase.co haben (ohne / am Ende).");
}

const admin = createClient(env.NEXT_PUBLIC_SUPABASE_URL, env.SUPABASE_SERVICE_ROLE_KEY, {
  auth: { persistSession: false, autoRefreshToken: false },
});

// Sicherheitsprüfung: nur im Testprojekt (QA-Testschule aus den Testdaten vorhanden).
const { data: school, error: schoolError } = await admin
  .from("schools")
  .select("id")
  .eq("id", "00000000-0000-4000-b000-0000000000a1")
  .eq("name", "QA-Schule Nord [TEST]")
  .maybeSingle();
if (schoolError) fail(`Verbindung zu Supabase fehlgeschlagen (${schoolError.message}). Schlüssel prüfen.`);
if (!school) fail("Das ist nicht das Testprojekt (QA-Testschule fehlt) – abgebrochen, nichts geändert.");

// Fehlende Geheimnisse ergänzen (vorhandene bleiben unverändert).
const secret = () => randomBytes(48).toString("base64");
const defaults = {
  NEXT_PUBLIC_SITE_URL: "http://localhost:3000",
  APP_SECRET: secret(),
  STUDENT_PASSWORD_PEPPER: secret(),
  CRON_SECRET: secret(),
  PRIVATE_CONTENT_KEYS: `k1:${randomBytes(32).toString("base64")}`,
  PURCHASE_TEST_MODE: "true",
  DEMO_ACCESS_ENABLED: "true",
};
const added = [];
for (const [k, v] of Object.entries(defaults)) {
  if (!env[k]) {
    env[k] = v;
    while (lines.length && lines[lines.length - 1] === "") lines.pop();
    lines.push(`${k}=${v}`);
    added.push(k);
  }
}
if (added.length) writeFileSync(ENV_FILE, lines.join("\n").replace(/\n*$/, "\n"));

// Passwörter der fiktiven Konten setzen.
const alphabet = "ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz23456789";
const pick = (n) => Array.from({ length: n }, () => alphabet[randomInt(alphabet.length)]).join("");
const password = `Reso-${pick(6)}-${pick(6)}`;
const studentPassword = (id) =>
  createHmac("sha256", env.STUDENT_PASSWORD_PEPPER).update(`student:${id}:${PIN}`).digest("base64url");

const { data: list, error: listError } = await admin.auth.admin.listUsers({ perPage: 1000 });
if (listError) fail(`Konten konnten nicht gelesen werden (${listError.message}).`);
const users = list.users.filter((u) => TEST_ID.test(u.id) && TEST_EMAIL.test(u.email ?? ""));
if (users.length === 0) fail("Keine Testkonten gefunden – wurden die Testdaten eingespielt?");

const adults = [];
const students = [];
for (const u of users) {
  const isStudent = u.app_metadata?.account_kind === "student";
  const { error } = await admin.auth.admin.updateUserById(u.id, {
    password: isStudent ? studentPassword(u.id) : password,
  });
  if (error) fail(`Passwort für ein Testkonto konnte nicht gesetzt werden (${error.message}).`);
  const name = u.user_metadata?.display_name ?? "";
  if (isStudent) students.push([u.app_metadata.username, name]);
  else adults.push([u.email, name]);
}

const { data: roles } = await admin.from("user_roles").select("user_id, role_key");
const roleOf = (email) => {
  const u = users.find((x) => x.email === email);
  return (roles ?? [])
    .filter((r) => r.user_id === u?.id)
    .map((r) => r.role_key)
    .join(", ");
};

const text = [
  "RESO – Testzugang (NUR Testprojekt, fiktive Daten). Nicht weitergeben, nicht einchecken.",
  "",
  "App starten:  npm run build  und dann  npm run start  → im Browser http://localhost:3000",
  "",
  `Erwachsene – Anmeldung unter „Anmelden“ mit E-Mail und Passwort:  ${password}`,
  ...adults.sort().map(([e, n]) => `  ${e.padEnd(36)} ${n}  (${roleOf(e) || "noch keine Rolle"})`),
  "",
  `Schüler:innen – „Als Schüler:in anmelden“ mit Benutzername und PIN ${PIN}:`,
  ...students.sort().map(([u, n]) => `  ${String(u).padEnd(36)} ${n}`),
  "",
].join("\n");
writeFileSync(OUT_FILE, text);

console.log(`✓ Testprojekt erkannt, ${users.length} Testkonten vorbereitet.`);
if (added.length) console.log(`✓ In ${ENV_FILE} ergänzt: ${added.join(", ")} (Werte nicht angezeigt).`);
console.log(`✓ Zugangsdaten stehen in ${OUT_FILE}.`);
