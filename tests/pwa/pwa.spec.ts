import { expect, test } from "@playwright/test";

/** Was der Service Worker gespeichert hat (nur Pfade). */
async function cachedPaths(page: import("@playwright/test").Page) {
  return page.evaluate(async () => {
    const paths: string[] = [];
    for (const key of await caches.keys()) {
      const cache = await caches.open(key);
      for (const req of await cache.keys()) paths.push(new URL(req.url).pathname);
    }
    return paths;
  });
}

test("the service worker stores only static files and shows the offline page without network", async ({
  page,
  context,
}) => {
  await page.goto("/de");
  await page.evaluate(() => navigator.serviceWorker.ready);
  await expect.poll(() => page.evaluate(() => Boolean(navigator.serviceWorker.controller))).toBe(true);

  // Öffentliche und geschützte Seiten aufrufen (geschützte leiten zur Anmeldung).
  for (const path of ["/de/start", "/de/login", "/de/today", "/de/checkin", "/de/login/student"]) {
    await page.goto(path);
  }
  await page.request.get("/api/media/00000000-0000-0000-0000-000000000000").catch(() => undefined);

  const paths = await cachedPaths(page);
  expect(paths).toContain("/offline.html");
  expect(paths.some((p) => p.startsWith("/_next/static/"))).toBe(true);
  for (const p of paths) {
    expect(p, `unexpected cache entry ${p}`).toMatch(/^\/(_next\/static\/|icons\/|offline\.html$)/);
  }

  await context.setOffline(true);
  await page.goto("/de/today").catch(() => undefined);
  await expect(page.getByRole("heading", { name: "Keine Verbindung" })).toBeVisible();
  await expect(page.locator("body")).not.toContainText("Heute");
  // „Erneut versuchen“ ohne Netz bleibt auf der Offline-Seite …
  await page.getByRole("button", { name: "Erneut versuchen" }).click();
  await expect(page.getByRole("heading", { name: "Keine Verbindung" })).toBeVisible();
  // … mit Netz lädt die Seite von selbst neu (geschützt → Anmeldung).
  await context.setOffline(false);
  await expect(page).toHaveURL(/\/de\/login/);
});

test("pages link the manifest and the Apple icon and are not indexed", async ({ page }) => {
  await page.goto("/de");
  const href = await page.locator('link[rel="manifest"]').getAttribute("href");
  expect(href).toBe("/manifest.webmanifest");
  await expect(page.locator('link[rel="apple-touch-icon"]')).toHaveAttribute("href", "/icons/apple-touch-icon.png");
  await expect(page.locator('meta[name="robots"]')).toHaveAttribute("content", /noindex/);
});
