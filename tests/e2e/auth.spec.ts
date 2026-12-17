import { expect, test } from "@playwright/test";

// Modus „nicht verbunden“: keine Supabase-Konfiguration.

test("login page explains that the database is not connected", async ({ page }) => {
  await page.goto("/de/login?as=teacher");
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("Willkommen zurück");
  await expect(page.getByText("Anmeldung für Lehrkräfte und Trainer:innen.")).toBeVisible();
  await expect(page.getByText("Noch nicht verbunden")).toBeVisible();
  await expect(page.getByRole("button", { name: "Anmelden" })).toBeDisabled();
  await expect(page.getByRole("link", { name: "Konto erstellen" })).toHaveAttribute("href", "/de/register?as=teacher");
});

test("role selection leads students to the class code entry", async ({ page }) => {
  await page.goto("/de/start");
  await page.getByRole("link", { name: /Schüler/ }).click();
  await expect(page).toHaveURL(/\/de\/join$/);
  await expect(page.getByRole("heading", { name: "Klassencode eingeben" })).toBeVisible();
  await expect(page.getByRole("progressbar", { name: "Schritt 1 von 3" })).toBeVisible();
  await expect(page.getByRole("link", { name: "Ich habe bereits ein Konto" })).toHaveAttribute(
    "href",
    "/de/login/student",
  );
});

test("app areas require sign-in", async ({ page }) => {
  for (const path of ["/de/today", "/de/teach/classes", "/de/family", "/de/admin", "/de/profile"]) {
    await page.goto(path);
    await expect(page, path).toHaveURL(/\/de\/login/);
  }
});

test("onboarding and activation are not reachable without a database", async ({ page }) => {
  await page.goto("/de/onboarding/privacy");
  await expect(page.getByText("Noch nicht verbunden")).toBeVisible();
  await page.goto("/de/activate");
  await expect(page.getByText("Noch nicht verbunden")).toBeVisible();
});

test("join steps without a valid join token fall back to the code entry", async ({ page }) => {
  await page.goto("/de/join/profile");
  await expect(page).toHaveURL(/\/de\/join$/);
});

test("demo page explains when demo access is switched off", async ({ page }) => {
  await page.goto("/de");
  await page.getByRole("link", { name: "Demo-Konto testen" }).click();
  await expect(page).toHaveURL(/\/de\/demo$/);
  await expect(page.getByText("nicht eingeschaltet")).toBeVisible();
  await expect(page.getByRole("button", { name: "Als Schüler:in" })).toHaveCount(0);
});

test("register page offers exactly the self-service roles", async ({ page }) => {
  await page.goto("/en/register?as=parent");
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("Create account");
  const radios = page.getByRole("radiogroup", { name: "I am registering as" }).getByRole("radio");
  await expect(radios).toHaveCount(3);
  await expect(page.getByRole("radio", { name: /Parent/ })).toBeChecked();
});
