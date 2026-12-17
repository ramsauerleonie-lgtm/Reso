import { expect, test, type Browser } from "@playwright/test";
import { login, QA_PIN, type Account } from "./helpers";

// Ende-zu-Ende-Abläufe mit echter Datenbank (RLS) und fiktiven QA-Konten.
// Läuft nur im Desktop-Projekt (siehe playwright.stack.config.ts); die Abläufe verändern Daten und bauen aufeinander auf.
test.describe.configure({ mode: "serial" });

// Demo-Konten sind Schaukonten (nur lesend) – schreibende Abläufe nutzen die QA-Konten.
const MIA: Account = { key: "mia", kind: "student", username: "qa.mia", start: [] };
const DEMO_TEACHER: Account = { key: "t", kind: "adult", email: "demo.lehrkraft@demo.reso.invalid", start: [] };
const DEMO_PARENT: Account = { key: "p", kind: "adult", email: "demo.eltern@demo.reso.invalid", start: [] };
const QA_TEACHER: Account = { key: "qt", kind: "adult", email: "lehrkraft@qa.reso.invalid", start: [] };
const QA_PARENT: Account = { key: "qp", kind: "adult", email: "eltern@qa.reso.invalid", start: [] };
const SUPPORT: Account = { key: "s", kind: "adult", email: "support@qa.reso.invalid", start: [] };
const SECRET = `QA-Geheimnis-${Date.now()}`;

async function asUser(browser: Browser, account: Account) {
  const context = await browser.newContext({ locale: "de-DE", timezoneId: "Europe/Vienna" });
  const page = await context.newPage();
  await login(page, account);
  return { page, close: () => context.close() };
}

test("student saves a private check-in; it stays visible only to the student", async ({ browser }) => {
  const s = await asUser(browser, MIA);
  await s.page.goto("/de/checkin", { waitUntil: "networkidle" });
  await s.page.getByLabel("Was beschäftigt dich heute?").fill(SECRET);
  await s.page.getByRole("button", { name: "Weiter" }).click();
  await s.page.getByRole("heading", { name: "Dein Moment" }).waitFor();
  const next = s.page.getByRole("button", { name: "Weiter" });
  if (await next.isVisible()) {
    await next.click();
    await s.page.getByRole("button", { name: "Privat speichern" }).click();
  } else {
    await s.page.getByRole("button", { name: "Check-in speichern" }).click();
  }
  await expect(s.page.getByRole("status")).toContainText("gespeichert");
  await s.page.getByRole("link", { name: /Eintrag ansehen/ }).click();
  await expect(s.page.getByText(SECRET)).toBeVisible();
  await expect(s.page.getByText("Nur ich").first()).toBeVisible();
  await s.close();

  // Lehrkraft, Eltern und Support sehen den Text nirgends.
  for (const [account, paths] of [
    [
      QA_TEACHER,
      ["/de/teach", "/de/teach/shared", "/de/teach/students", "/de/teach/classes/00000000-0000-4000-c000-0000000000a1"],
    ],
    [QA_PARENT, ["/de/family", "/de/family/progress", "/de/family/children"]],
    [SUPPORT, ["/de/admin/users/00000000-0000-4000-a000-0000000000b1", "/de/admin/support"]],
  ] as const) {
    const o = await asUser(browser, account);
    for (const path of paths) {
      await o.page.goto(path, { waitUntil: "networkidle" });
      await expect(o.page.locator("body")).not.toContainText(SECRET);
    }
    await o.close();
  }
});

test("tenant separation: a teacher cannot open another school's class or student", async ({ browser }) => {
  const t = await asUser(browser, DEMO_TEACHER);
  for (const path of [
    "/de/teach/classes/00000000-0000-4000-c000-0000000000a1",
    "/de/admin/schools/00000000-0000-4000-b000-0000000000a1",
    "/de/admin/users/00000000-0000-4000-a000-0000000000b1",
  ]) {
    await t.page.goto(path, { waitUntil: "networkidle" });
    const body = t.page.locator("body");
    await expect(body).not.toContainText("QA 6a");
    await expect(body).not.toContainText("Mia [TEST]");
    await expect(body).not.toContainText("QA-Schule Nord");
  }
  await t.close();
});

test("teacher creates a class, a student joins with the class code and is admitted after approval", async ({
  browser,
}) => {
  const t = await asUser(browser, QA_TEACHER);
  await t.page.goto("/de/teach/classes", { waitUntil: "networkidle" });
  // Eindeutiger Name je Lauf. Im Dev-Modus kann die Hydration eine frühe Eingabe
  // verwerfen; dann blockiert die Formularprüfung das Absenden. Erneut füllen nur,
  // solange noch keine Bestätigung da ist – so entsteht nie eine zweite Klasse.
  const className = `QA ${Date.now() % 100000}`;
  const created = t.page.getByText(`Klasse ${className} angelegt`);
  await expect(async () => {
    if (await created.isVisible()) return;
    await t.page.getByLabel("Klassenname").fill(className);
    await expect(t.page.getByLabel("Klassenname")).toHaveValue(className);
    await t.page.getByRole("button", { name: "Klasse anlegen" }).click();
    await expect(created).toBeVisible({ timeout: 5_000 });
  }).toPass({ timeout: 60_000 });
  const text = await t.page.locator("body").innerText();
  const code = text.match(/\b[A-Z0-9]{4}-[A-Z0-9]{4}\b/)?.[0];
  expect(code, "class code shown once").toBeTruthy();
  const classUrl = t.page.url();

  // Schüler:in tritt in einem neuen Browser bei
  const ctx = await browser.newContext({ locale: "de-DE" });
  const s = await ctx.newPage();
  await s.goto("/de/join", { waitUntil: "networkidle" });
  await s.getByLabel("Klassencode").fill(code!);
  await s.getByRole("button", { name: "Code prüfen" }).click();
  await expect(s.getByRole("heading", { name: "Das ist deine Klasse" })).toBeVisible();
  await expect(s.locator("body")).toContainText(className);
  await s.getByRole("link", { name: "Klasse beitreten" }).click();
  const username = `qa.neu${Date.now() % 100000}`;
  await s.getByLabel("Vorname oder Alias").fill("Neo [TEST]");
  await s.getByLabel("Benutzername").fill(username);
  await s.getByLabel("Persönliche PIN").fill(QA_PIN);
  await s.getByLabel("PIN wiederholen").fill(QA_PIN);
  await s.getByRole("button", { name: "Profil erstellen" }).click();
  await s.waitForURL((u) => !/\/join\/profile/.test(u.pathname), { timeout: 30_000 });
  await expect(s.locator("body")).not.toContainText("Etwas ist schiefgelaufen");

  // Lehrkraft bestätigt
  await t.page.goto(classUrl.includes("/teach/classes/") ? classUrl : "/de/teach/classes", {
    waitUntil: "networkidle",
  });
  if (!/\/teach\/classes\/[0-9a-f-]{36}/.test(t.page.url())) {
    await t.page.getByRole("link", { name: className }).first().click();
    await t.page.waitForLoadState("networkidle");
  }
  await expect(t.page.getByText("Neo [TEST]")).toBeVisible();
  await t.page.getByRole("button", { name: "Bestätigen" }).first().click();
  await expect(t.page.getByRole("button", { name: "Bestätigen" })).toHaveCount(0);
  await t.close();

  // Danach normal anmelden (zuerst Onboarding)
  await s.context().clearCookies();
  await login(s, { key: "neo", kind: "student", username, start: [] });
  await expect(s).toHaveURL(/\/(onboarding|today)/);
  await ctx.close();
});

test("parent sees the linked child's learning progress, but no other child", async ({ browser }) => {
  const p = await asUser(browser, DEMO_PARENT);
  await p.page.goto("/de/family/progress", { waitUntil: "networkidle" });
  await expect(p.page.locator("body")).toContainText("Ada [DEMO]");
  await expect(p.page.locator("body")).not.toContainText("Ben [DEMO]");
  await expect(p.page.locator("body")).not.toContainText("Mia [TEST]");
  await p.close();
});
