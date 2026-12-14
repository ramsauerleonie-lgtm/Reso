// Screenshots der Schüler-Screens (iPhone 14) für den Vergleich mit den Designtafeln.
// Voraussetzung: lokaler Stapel + App laufen (siehe playwright.stack.config.ts).
//   node scripts/local-stack/screens.mjs <ausgabeordner> [baseURL]
import { chromium, devices } from "playwright";
import { mkdirSync } from "node:fs";

const out = process.argv[2] ?? "screens";
const base = process.argv[3] ?? "http://localhost:3200";
mkdirSync(out, { recursive: true });
const browser = await chromium.launch();
const ctx = await browser.newContext({ ...devices["iPhone 14"], deviceScaleFactor: 1, locale: "de-DE", timezoneId: "Europe/Vienna" });
const page = await ctx.newPage();
async function shot(name, path) {
  await page.goto(base + path, { waitUntil: "networkidle" });
  await page.waitForTimeout(400);
  await page.screenshot({ path: `${out}/${name}.png`, fullPage: true });
}
for (const [n, p] of [["01-welcome", "/de"], ["01-join", "/de/join"]]) await shot(n, p);
await page.goto(base + "/de/login/student", { waitUntil: "networkidle" });
await page.getByLabel("Benutzername").fill("demo.ada");
await page.getByLabel("PIN", { exact: true }).fill("482916");
await page.getByRole("button", { name: "Anmelden" }).click();
await page.waitForURL((u) => !/login/.test(u.pathname));
const pages = [
  ["03-today", "/de/today"],
  ["03-checkin", "/de/checkin"],
  ["04-programs", "/de/programs"],
  ["04-discover", "/de/programs/discover"],
  ["04-program", "/de/programs/school-of-joy-de"],
  ["04-modules", "/de/programs/school-of-joy-de/modules"],
  ["05-module", "/de/programs/school-of-joy-de/modules/1"],
  ["06-library", "/de/library"],
  ["08-progress", "/de/progress"],
  ["08-calendar", "/de/progress/calendar"],
  ["09-notifications", "/de/notifications"],
  ["09-saved", "/de/saved"],
  ["10-profile", "/de/profile"],
  ["10-privacy", "/de/profile/privacy"],
  ["10-settings", "/de/settings"],
];
for (const [n, p] of pages) await shot(n, p);
await browser.close();
console.log("ok", out);
