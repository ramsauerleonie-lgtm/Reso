import { expect, test } from "@playwright/test";

test("start page shows claim and both actions", async ({ page }) => {
  await page.goto("/");
  await expect(page).toHaveURL(/\/de$/);
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("Resonanz beginnt bei dir.");
  await expect(page.getByRole("link", { name: "Anmelden" })).toBeVisible();
  await expect(page.getByRole("link", { name: "Demo-Konto testen" })).toBeVisible();
});

test("sign in leads to role selection with four options", async ({ page }) => {
  await page.goto("/de");
  await page.getByRole("link", { name: "Anmelden" }).click();
  await expect(page).toHaveURL(/\/de\/start$/);
  await expect(page.getByRole("heading", { name: "Wie möchtest du starten?" })).toBeVisible();
  const options = page.getByRole("list", { name: "Zugangsarten" }).getByRole("link");
  await expect(options).toHaveCount(4);
  await expect(options.first()).toHaveAttribute("href", "/de/join");
});

test("language can be switched to English", async ({ page }) => {
  await page.goto("/de/start", { waitUntil: "networkidle" });
  await page.getByLabel("Sprache").selectOption("en");
  await expect(page).toHaveURL(/\/en\/start$/);
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("How would you like to start?");
  await expect(page.locator("html")).toHaveAttribute("lang", "en");
});

test("unknown pages show the localized 404", async ({ page }) => {
  const res = await page.goto("/de/gibt-es-nicht");
  expect(res?.status()).toBe(404);
  await expect(page.getByRole("heading", { name: "Diese Seite gibt es nicht" })).toBeVisible();
});
