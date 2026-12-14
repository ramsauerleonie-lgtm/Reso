import { expect, test } from "@playwright/test";

// Modus „verbunden“ mit absichtlich unerreichbarer Supabase-Adresse (siehe playwright.config.ts):
// prüft Formularverdrahtung, serverseitige Validierung und Fehlerpfade ohne echte Datenbank.

test("adult login validates on the server and fails safely when the database is unreachable", async ({ page }) => {
  await page.goto("/de/login", { waitUntil: "networkidle" });
  await expect(page.getByText("Noch nicht verbunden")).toHaveCount(0);

  await page.getByRole("button", { name: "Anmelden" }).click();
  await expect(page.getByText("Bitte gib eine gültige E-Mail-Adresse ein.")).toBeVisible();
  await expect(page.getByLabel("E-Mail-Adresse")).toHaveAttribute("aria-invalid", "true");

  await page.getByLabel("E-Mail-Adresse").fill("kim@example.test");
  await page.getByLabel("Passwort", { exact: true }).fill("Bergblick2026");
  await page.getByRole("button", { name: "Anmelden" }).click();
  await expect(page.getByRole("alert").filter({ hasText: "Das hat leider nicht geklappt" })).toBeVisible();
  // Eingaben bleiben erhalten, Passwörter nicht.
  await expect(page.getByLabel("E-Mail-Adresse")).toHaveValue("kim@example.test");
});

test("registration reports mismatching passwords and missing consent", async ({ page }) => {
  await page.goto("/de/register?as=private_participant", { waitUntil: "networkidle" });
  await page.getByLabel("Name").fill("Kim");
  await page.getByLabel("E-Mail-Adresse").fill("kim@example.test");
  await page.getByLabel("Passwort", { exact: true }).fill("Bergblick2026");
  await page.getByLabel("Passwort wiederholen").fill("Bergblick2027");
  await page.getByRole("button", { name: "Konto erstellen" }).click();
  await expect(page.getByText("Die Passwörter stimmen nicht überein.")).toBeVisible();
  await expect(page.getByText("Bitte bestätige, um fortzufahren.")).toBeVisible();
  await expect(page.getByRole("radio", { name: /Private:r Teilnehmer:in/ })).toBeChecked();
});

test("class code entry validates format before contacting the database", async ({ page }) => {
  await page.goto("/de/join", { waitUntil: "networkidle" });
  await page.getByLabel("Klassencode").fill("ABC");
  await page.getByRole("button", { name: "Code prüfen" }).click();
  await expect(page.getByText("Der Code hat nicht die richtige Länge.")).toBeVisible();

  await page.getByLabel("Klassencode").fill("abcd-efgh");
  await expect(page.getByLabel("Klassencode")).toHaveValue("ABCD-EFGH");
  await page.getByRole("button", { name: "Code prüfen" }).click();
  await expect(page.getByRole("alert").filter({ hasText: "Das hat leider nicht geklappt" })).toBeVisible();
  await expect(page).toHaveURL(/\/de\/join$/);
});

test("student login rejects malformed PINs", async ({ page }) => {
  await page.goto("/de/login/student", { waitUntil: "networkidle" });
  await page.getByLabel("Benutzername").fill("mia.sonne");
  await page.getByLabel("PIN", { exact: true }).fill("12");
  await page.getByRole("button", { name: "Anmelden" }).click();
  await expect(page.getByText("Die PIN besteht aus genau 6 Ziffern.")).toBeVisible();
});

test("PIN reset rejects trivial PINs", async ({ page }) => {
  await page.goto("/de/login/student/reset", { waitUntil: "networkidle" });
  await page.getByLabel("Einmalcode").fill("ABCDE-FGHJK");
  await page.getByLabel("Persönliche PIN").fill("123456");
  await page.getByLabel("PIN wiederholen").fill("123456");
  await page.getByRole("button", { name: "PIN speichern und anmelden" }).click();
  await expect(page.getByText(/zu leicht zu erraten/)).toBeVisible();
});

test("protected areas redirect to the login without a session", async ({ page }) => {
  await page.goto("/de/teach/classes");
  await expect(page).toHaveURL(/\/de\/login/);
  await page.goto("/de/onboarding/goals");
  await expect(page).toHaveURL(/\/de\/login\?next=%2Fonboarding%2Fgoals/);
});

test("school management and licence areas require a session", async ({ page }) => {
  for (const path of [
    "/de/licenses",
    "/de/teach/students",
    "/de/teach/products",
    "/de/teach/classes/00000000-0000-4000-a000-000000000001/import",
    "/de/admin/licenses",
    "/de/admin/schools",
  ]) {
    await page.goto(path);
    await expect(page, path).toHaveURL(/\/de\/login/);
  }
});

test("programme and learning areas require a session", async ({ page }) => {
  for (const path of [
    "/de/programs",
    "/de/programs/discover",
    "/de/programs/school-of-joy-de/modules/1",
    "/de/progress",
    "/de/saved",
  ]) {
    await page.goto(path);
    await expect(page, path).toHaveURL(/\/de\/login/);
  }
});

test("personal growth areas require a session", async ({ page }) => {
  for (const path of [
    "/de/checkin",
    "/de/growth",
    "/de/growth/journal",
    "/de/growth/goals",
    "/de/progress/calendar",
    "/de/progress/checkins",
    "/de/progress/entries/00000000-0000-4000-a000-000000000001",
    "/de/teach/shared",
    "/de/profile/privacy",
    "/de/community",
    "/de/community/rules",
    "/de/community/saved",
    "/de/messages",
    "/de/moderation",
    "/de/notifications",
    "/de/projects",
    "/de/projects/ideas",
    "/de/projects/new",
    "/de/projects/00000000-0000-4000-a000-000000000001",
    "/de/projects/results/00000000-0000-4000-a000-000000000001",
    "/de/admin/projects",
    "/de/family",
    "/de/family/progress?weeks=4",
    "/de/family/programs",
    "/de/family/children",
    "/de/family/materials/00000000-0000-4000-a000-000000000001",
  ]) {
    await page.goto(path);
    await expect(page, path).toHaveURL(/\/de\/login/);
  }
});

test("protected media is never served without a session", async ({ request }) => {
  const res = await request.get("/api/media/f0000000-0000-4000-a000-000000000101", { maxRedirects: 0 });
  expect(res.status()).toBe(401);
  expect(res.headers()["cache-control"] ?? "").toContain("no-store");
  const bad = await request.get("/api/media/not-a-uuid", { maxRedirects: 0 });
  expect([400, 404]).toContain(bad.status());
});

test("administration, content and support areas require a session", async ({ page }) => {
  const id = "00000000-0000-4000-a000-000000000001";
  for (const path of [
    "/de/admin",
    "/de/admin/content",
    "/de/admin/content/programs/new",
    `/de/admin/content/programs/${id}`,
    `/de/admin/content/programs/${id}/modules/new`,
    `/de/admin/content/modules/${id}`,
    `/de/admin/content/modules/${id}/contents/new`,
    `/de/admin/content/contents/${id}`,
    "/de/admin/content/media",
    "/de/admin/content/impulses",
    "/de/admin/users",
    `/de/admin/users/${id}`,
    "/de/admin/support",
    `/de/admin/support/${id}`,
    "/de/admin/settings",
    "/de/help",
    "/de/help/support",
    `/de/help/support/${id}`,
  ]) {
    await page.goto(path);
    await expect(page, path).toHaveURL(/\/de\/login/);
  }
});

test("protected files are never served without a session", async ({ request }) => {
  const id = "f0000000-0000-4000-a000-000000000101";
  for (const query of ["type=asset", "type=cover", "type=support", `type=image&content=${id}`]) {
    const res = await request.get(`/api/files/${id}?${query}`, { maxRedirects: 0 });
    expect(res.status(), query).toBe(401);
    expect(res.headers()["cache-control"] ?? "").toContain("no-store");
  }
  for (const url of [`/api/files/${id}`, `/api/files/${id}?type=other`, "/api/files/not-a-uuid?type=asset"]) {
    const res = await request.get(url, { maxRedirects: 0 });
    expect(res.status(), url).toBe(404);
  }
});

test("calendar, surveys and feedback require a session", async ({ page }) => {
  const id = "00000000-0000-4000-a000-000000000002";
  for (const path of [
    "/de/events",
    "/de/events?m=2026-12",
    "/de/events/new",
    `/de/events/${id}`,
    `/de/events/${id}/edit`,
    "/de/surveys",
    "/de/surveys/new",
    `/de/surveys/${id}`,
    `/de/surveys/${id}/edit`,
    `/de/surveys/${id}/results`,
    "/de/admin/feedback",
  ]) {
    await page.goto(path);
    await expect(page, path).toHaveURL(/\/de\/login/);
  }
});

test("calendar files are never served without a session", async ({ request }) => {
  for (const id of ["mine", "f0000000-0000-4000-a000-000000000102"]) {
    const res = await request.get(`/api/calendar/${id}`, { maxRedirects: 0 });
    expect(res.status(), id).toBe(401);
    expect(res.headers()["cache-control"] ?? "").toContain("no-store");
  }
  const bad = await request.get("/api/calendar/not-a-uuid", { maxRedirects: 0 });
  expect(bad.status()).toBe(404);
});

test("notifications, settings, assistant and integrations require a session", async ({ page }) => {
  for (const path of [
    "/de/notifications",
    "/de/settings",
    "/de/settings/notifications",
    "/de/assistant",
    "/de/admin/integrations",
    "/de/admin/integrations?status=failed",
    "/de/admin/notices",
  ]) {
    await page.goto(path);
    await expect(page, path).toHaveURL(/\/de\/login/);
  }
});

test("scheduled jobs never run without the secret", async ({ request }) => {
  for (const job of ["dispatch", "scheduled", "cleanup", "unknown"]) {
    const variants: Record<string, string>[] = [
      {},
      { authorization: "Bearer falsch" },
      { authorization: "x".repeat(40) },
    ];
    for (const headers of variants) {
      const get = await request.get(`/api/cron/${job}`, { headers, maxRedirects: 0 });
      expect(get.status(), job).toBe(401);
      expect(get.headers()["cache-control"] ?? "").toContain("no-store");
      const post = await request.post(`/api/cron/${job}`, { headers, maxRedirects: 0 });
      expect(post.status(), job).toBe(401);
    }
  }
});

test("purchase webhooks are locked until a verified adapter exists", async ({ request }) => {
  for (const provider of ["ablefy", "test", "other"]) {
    const res = await request.post(`/api/webhooks/purchases/${provider}`, {
      data: { event: "purchase", email: "kim@example.test" },
      maxRedirects: 0,
    });
    expect(res.status(), provider).toBe(501);
  }
});

test("the service worker caches only static files and is never cached itself", async ({ request }) => {
  const res = await request.get("/sw.js");
  expect(res.status()).toBe(200);
  expect(res.headers()["cache-control"] ?? "").toContain("no-store");
  const body = await res.text();
  expect(body).toContain('addEventListener("push"');
  // Nur Programmdateien/Icons werden gespeichert; Seiten gehen ins Netz (ohne Netz: Offline-Seite).
  expect(body).toContain('url.pathname.startsWith("/_next/static/")');
  // Verhalten (was tatsächlich gespeichert wird) prüft tests/pwa im Produktions-Build.
});

test("the app is installable and not indexed", async ({ request }) => {
  const manifest = await request.get("/manifest.webmanifest");
  expect(manifest.status()).toBe(200);
  const json = await manifest.json();
  expect(json.display).toBe("standalone");
  expect(json.start_url).toBe("/home");
  for (const icon of json.icons as { src: string }[]) expect((await request.get(icon.src)).status()).toBe(200);
  expect((await request.get("/icons/apple-touch-icon.png")).status()).toBe(200);
  expect((await request.get("/offline.html")).status()).toBe(200);
  expect(await (await request.get("/robots.txt")).text()).toContain("Disallow: /");
  const page = await request.get("/de");
  expect(page.headers()["x-robots-tag"]).toBe("noindex, nofollow");
  expect(page.headers()["content-security-policy"]).toContain("frame-ancestors 'none'");
});

test("the installed app opens the start page without a session", async ({ page }) => {
  await page.goto("/home");
  await expect(page).toHaveURL(/\/de$/);
});

test("a class code from a QR link is prefilled", async ({ page }) => {
  await page.goto("/de/join?code=abcd-efgh", { waitUntil: "networkidle" });
  await expect(page.getByLabel("Klassencode")).toHaveValue("ABCD-EFGH");
});

test("a forged join cookie is ignored", async ({ page, context, baseURL }) => {
  await context.addCookies([{ name: "reso_join", value: "eyJjb2RlSWQiOiJ4In0.forged", url: baseURL! }]);
  await page.goto("/de/join/confirm");
  await expect(page).toHaveURL(/\/de\/join$/);
});
