import { expect, test } from "@playwright/test";
import { checkPage } from "./helpers";

/** Demo-Zugang: jede Rolle ohne Passwort, überall lesbar, nirgends schreibbar. */
const ROLES = [
  {
    name: "Als Schüler:in",
    start: "/de/today",
    pages: [
      "/de/programs",
      "/de/programs/school-of-joy-de/modules/1/00000000-0000-4000-f000-000000000104",
      "/de/progress",
      "/de/growth",
      "/de/community",
      "/de/profile",
      "/de/progress/checkins",
    ],
  },
  {
    name: "Als Lehrkraft",
    start: "/de/teach",
    pages: [
      "/de/teach/classes",
      "/de/teach/classes/00000000-0000-4000-c000-000000000001",
      "/de/teach/classes/00000000-0000-4000-c000-000000000001?tab=students",
      "/de/teach/students",
      "/de/teach/products",
      "/de/community",
      "/de/notifications",
    ],
  },
  {
    name: "Als Elternteil",
    start: "/de/family",
    pages: ["/de/family/progress", "/de/family/programs", "/de/family/children"],
  },
  { name: "Als private Teilnehmer:in", start: "/de/today", pages: ["/de/programs", "/de/progress", "/de/licenses"] },
];

for (const role of ROLES) {
  test(`Demo ${role.name}`, async ({ page }, info) => {
    await page.goto("/de/demo", { waitUntil: "networkidle" });
    await page.getByRole("button", { name: role.name }).click();
    await page.waitForURL(`**${role.start}`);
    const problems = [];
    for (const path of [role.start, ...role.pages]) {
      problems.push(...(await checkPage(page, path, info.project.name === "desktop")));
      await expect(page.getByRole("note").filter({ visible: true }).first()).toContainText("nicht gespeichert");
    }
    expect(problems).toEqual([]);
    await page.getByRole("button", { name: "Demo beenden" }).filter({ visible: true }).click();
    await page.waitForURL("**/de/demo");
    await page.goto(role.start);
    await expect(page).toHaveURL(/\/login/);
  });
}

test("Demo speichert nichts: eigenes Ziel wird abgelehnt", async ({ page }) => {
  await page.goto("/de/demo", { waitUntil: "networkidle" });
  await page.getByRole("button", { name: "Als Schüler:in" }).click();
  await page.waitForURL("**/de/today");
  await page.goto("/de/growth/goals", { waitUntil: "networkidle" });
  const title = `Besuchertext ${Date.now()}`;
  await page.getByRole("textbox").filter({ visible: true }).first().fill(title);
  await page.keyboard.press("Enter");
  await expect(page.getByText("In der Demo wird nichts gespeichert").filter({ visible: true }).first()).toBeVisible();
  await page.reload({ waitUntil: "networkidle" });
  await expect(page.getByText("[DEMO] Jeden Tag eine kleine Pause").filter({ visible: true })).toBeVisible();
  await expect(page.getByText(title)).toHaveCount(0);
});
