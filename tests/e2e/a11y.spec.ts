import AxeBuilder from "@axe-core/playwright";
import { expect, test } from "@playwright/test";

const PAGES = [
  "/de",
  "/de/start",
  "/en/start",
  "/de/design-system",
  "/de/design-system/preview/student",
  "/de/design-system/preview/student/programs",
  "/de/design-system/preview/student/library",
  "/de/design-system/preview/student/progress",
  "/de/design-system/preview/student/profile",
  "/de/design-system/preview/teacher",
  "/de/design-system/preview/parent",
  "/de/design-system/preview/admin",
  "/de/login",
  "/en/login",
  "/de/register",
  "/de/forgot-password",
  "/de/login/student",
  "/de/login/student/reset",
  "/de/join",
  "/de/demo",
  "/de/register/check-email",
];

for (const scheme of ["light", "dark"] as const) {
  test.describe(`accessibility (${scheme})`, () => {
    test.use({ colorScheme: scheme });
    for (const path of PAGES) {
      test(`${path} has no WCAG 2.2 AA violations`, async ({ page }) => {
        await page.goto(path);
        await page.waitForLoadState("networkidle");
        // @axe-core/playwright is typed against a slightly older Playwright Page; runtime API is identical.
        type AxePage = ConstructorParameters<typeof AxeBuilder>[0]["page"];
        const results = await new AxeBuilder({ page: page as unknown as AxePage })
          .withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa"])
          .analyze();
        const summary = results.violations.map(
          (v) =>
            `${v.id}: ${v.nodes
              .map((n) => n.target.join(" "))
              .slice(0, 3)
              .join(", ")}`,
        );
        expect(summary).toEqual([]);
      });
    }
  });
}
