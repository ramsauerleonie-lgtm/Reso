import { expect, test } from "@playwright/test";

const preview = (role: string, path = "") => `/de/design-system/preview/${role}${path}`;

test.describe("role navigation", () => {
  for (const [role, home, labels] of [
    ["student", "/today", ["Heute", "Programme", "Wissen", "Fortschritt", "Profil"]],
    ["teacher", "/teach", ["Übersicht", "Klassen", "Schüler", "Produkte", "Profil"]],
    ["parent", "/family", ["Home", "Fortschritt", "Programme", "Kinder", "Profil"]],
  ] as const) {
    test(`${role} has five role-specific destinations`, async ({ page, isMobile }) => {
      await page.goto(preview(role, home));
      const nav = page.getByRole("navigation", { name: "Hauptnavigation" }).filter({ visible: true });
      await expect(nav).toHaveCount(1);
      await expect(nav.getByRole("link")).toHaveText([...labels]);
      await expect(nav.getByRole("link", { name: labels[0] })).toHaveAttribute("aria-current", "page");
      // No hamburger: the mobile view never shows a menu toggle.
      if (isMobile) await expect(page.getByRole("button", { name: /menü|menu/i })).toHaveCount(0);
    });
  }

  test("mobile uses bottom tabs, desktop uses the sidebar", async ({ page, isMobile }) => {
    await page.goto(preview("student"));
    const nav = page.getByRole("navigation", { name: "Hauptnavigation" }).filter({ visible: true });
    const box = await nav.boundingBox();
    const viewport = page.viewportSize()!;
    if (isMobile) {
      expect(box!.y + box!.height).toBeGreaterThan(viewport.height - 2);
      expect(box!.width).toBeGreaterThan(viewport.width - 2);
    } else {
      expect(box!.x).toBeLessThan(40);
      await expect(page.getByRole("navigation", { name: "Weitere Bereiche" })).toBeVisible();
    }
  });

  test("tab navigation updates the active item", async ({ page }) => {
    await page.goto(preview("student", "/today"));
    const nav = page.getByRole("navigation", { name: "Hauptnavigation" }).filter({ visible: true });
    await nav.getByRole("link", { name: "Fortschritt" }).click();
    await expect(page).toHaveURL(/\/progress$/);
    await expect(nav.getByRole("link", { name: "Fortschritt" })).toHaveAttribute("aria-current", "page");
    await expect(page.getByRole("heading", { name: "Dein Fortschritt" }).filter({ visible: true })).toBeVisible();
  });

  test("sign out asks for confirmation", async ({ page }) => {
    await page.goto(preview("student", "/profile"));
    await page.getByRole("button", { name: "Abmelden" }).filter({ visible: true }).first().click();
    const dialog = page.getByRole("alertdialog", { name: "Möchtest du dich abmelden?" });
    await expect(dialog).toBeVisible();
    await dialog.getByRole("button", { name: "Angemeldet bleiben" }).click();
    await expect(dialog).toBeHidden();
  });
});
