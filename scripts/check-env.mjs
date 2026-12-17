// Prüft die Produktionskonfiguration vor einem Deployment. Gibt NIE Werte aus, nur Namen.
//
// Aufruf: node scripts/check-env.mjs [datei]   (ohne Datei: aktuelle Umgebungsvariablen)
//         npm run check:env -- .env.production
// Exit-Code 1 bei Fehlern, 0 sonst (Warnungen werden angezeigt).
import { readFileSync } from "node:fs";

function parseEnvFile(file) {
  const env = {};
  for (const raw of readFileSync(file, "utf8").split(/\r?\n/)) {
    const line = raw.trim();
    if (!line || line.startsWith("#")) continue;
    const eq = line.indexOf("=");
    if (eq < 1) continue;
    let value = line.slice(eq + 1).trim();
    if (/^(["']).*\1$/.test(value)) value = value.slice(1, -1);
    env[line.slice(0, eq).trim()] = value;
  }
  return env;
}

const file = process.argv[2];
const env = file ? parseEnvFile(file) : process.env;
const errors = [];
const warnings = [];
const val = (k) => (env[k] ?? "").trim();
const has = (k) => val(k) !== "";

// Werte, die nur in Tests vorkommen (Playwright, QA-Stack) – nie produktiv verwenden.
const TEST_MARKERS = ["e2e-only", "e2e-fake", "stack-only", "local-stack", "example", "changeme"];

function requireSecret(key, min = 32) {
  if (!has(key)) return errors.push(`${key} fehlt`);
  if (val(key).length < min) errors.push(`${key} ist kürzer als ${min} Zeichen`);
  if (TEST_MARKERS.some((m) => val(key).toLowerCase().includes(m))) errors.push(`${key} enthält einen Testwert`);
}

function requireHttps(key) {
  if (!has(key)) return errors.push(`${key} fehlt`);
  let url;
  try {
    url = new URL(val(key));
  } catch {
    return errors.push(`${key} ist keine gültige Adresse`);
  }
  if (url.protocol !== "https:") errors.push(`${key} muss mit https:// beginnen`);
  if (val(key).endsWith("/")) warnings.push(`${key} sollte ohne abschließenden Schrägstrich angegeben werden`);
}

// --- Pflicht ---
requireHttps("NEXT_PUBLIC_SITE_URL");
requireHttps("NEXT_PUBLIC_SUPABASE_URL");
if (!has("NEXT_PUBLIC_SUPABASE_ANON_KEY")) errors.push("NEXT_PUBLIC_SUPABASE_ANON_KEY fehlt");
requireSecret("SUPABASE_SERVICE_ROLE_KEY", 20);
requireSecret("APP_SECRET");
requireSecret("STUDENT_PASSWORD_PEPPER");
requireSecret("CRON_SECRET");

if (!has("PRIVATE_CONTENT_KEYS")) {
  errors.push("PRIVATE_CONTENT_KEYS fehlt (ohne Schlüssel sind Check-in- und Reflexionstexte deaktiviert)");
} else {
  for (const entry of val("PRIVATE_CONTENT_KEYS").split(",")) {
    const [id, key] = entry.split(":");
    const bytes = key ? Buffer.from(key, "base64").length : 0;
    if (!id || bytes !== 32)
      errors.push("PRIVATE_CONTENT_KEYS: jeder Eintrag braucht die Form <id>:<base64 von 32 Byte>");
  }
  if (/(^|,)(e2e|stack|test):/.test(val("PRIVATE_CONTENT_KEYS")))
    errors.push("PRIVATE_CONTENT_KEYS enthält einen Testschlüssel");
}

// Geheimnisse dürfen nicht doppelt verwendet werden.
const secrets = ["APP_SECRET", "STUDENT_PASSWORD_PEPPER", "CRON_SECRET", "SUPABASE_SERVICE_ROLE_KEY"].filter(has);
for (let i = 0; i < secrets.length; i++)
  for (let j = i + 1; j < secrets.length; j++)
    if (val(secrets[i]) === val(secrets[j])) errors.push(`${secrets[i]} und ${secrets[j]} sind gleich`);

// --- Verboten in Produktion ---
if (val("PURCHASE_TEST_MODE") === "true") errors.push("PURCHASE_TEST_MODE darf in Produktion nicht aktiv sein");
if (val("DEMO_ACCESS_ENABLED") === "true")
  warnings.push("DEMO_ACCESS_ENABLED=true: Demo-Zugang ist ohne Anmeldung erreichbar");
if (val("ENABLE_DESIGN_SYSTEM") === "true") warnings.push("ENABLE_DESIGN_SYSTEM=true zeigt interne Designseiten");
if (has("NEXT_PUBLIC_ENABLE_SW")) warnings.push("NEXT_PUBLIC_ENABLE_SW ist nur für Tests gedacht");
const PUBLIC_OK = new Set(["NEXT_PUBLIC_SUPABASE_ANON_KEY", "NEXT_PUBLIC_VAPID_PUBLIC_KEY"]);
for (const key of Object.keys(env)) {
  if (key.startsWith("NEXT_PUBLIC_") && /SECRET|SERVICE|PRIVATE|PASS|TOKEN|KEY/.test(key) && !PUBLIC_OK.has(key))
    errors.push(`${key}: Geheimnisse nie mit NEXT_PUBLIC_ versehen (landen im Browser)`);
}

// --- Optionale Gruppen: ganz oder gar nicht ---
function group(name, keys) {
  const set = keys.filter(has);
  if (set.length > 0 && set.length < keys.length)
    errors.push(`${name} unvollständig: es fehlen ${keys.filter((k) => !has(k)).join(", ")}`);
  return set.length === keys.length;
}
// SMTP: Server + Absender nötig; Zugangsdaten nur paarweise (manche interne Relays brauchen keine).
const smtp = group("E-Mail (SMTP)", ["SMTP_HOST", "SMTP_FROM"]);
group("SMTP-Zugangsdaten", ["SMTP_USER", "SMTP_PASS"]);
const push = group("Web-Push", ["NEXT_PUBLIC_VAPID_PUBLIC_KEY", "VAPID_PRIVATE_KEY", "VAPID_SUBJECT"]);
if (has("AI_PROVIDER")) {
  if (val("AI_PROVIDER") !== "anthropic") errors.push("AI_PROVIDER: unbekannter Anbieter");
  if (!has("ANTHROPIC_API_KEY")) errors.push("AI_PROVIDER gesetzt, aber ANTHROPIC_API_KEY fehlt");
}
if (!smtp) warnings.push("Kein SMTP: App-E-Mails (Benachrichtigungen) sind aus");
if (!push) warnings.push("Kein Web-Push: Push-Benachrichtigungen sind aus");

// --- Ausgabe ---
console.log(`Konfiguration geprüft${file ? ` (${file})` : ""}.`);
for (const w of warnings) console.log(`  Hinweis: ${w}`);
for (const e of errors) console.log(`  FEHLER:  ${e}`);
if (errors.length) {
  console.log(`${errors.length} Fehler – nicht deployen.`);
  process.exit(1);
}
console.log("Keine Fehler.");
