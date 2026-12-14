import { test } from "@playwright/test";
import { checkPage, internalLinks, login, report, type Account, type PageProblem } from "./helpers";

// Rollen-Durchgänge: jede Rolle meldet sich an, besucht ihre Startbereiche und folgt allen
// internen Links bis zur zweiten Ebene. Geprüft werden Serverfehler, Fehlerseiten, Konsolenfehler,
// unübersetzte Schlüssel und (Desktop) WCAG 2.2 AA mit axe.
const ACCOUNTS: Account[] = [
  {
    key: "student-demo",
    kind: "student",
    username: "demo.ada",
    start: [
      "/de/today",
      "/de/settings",
      "/de/programs",
      "/de/library",
      "/de/progress",
      "/de/profile",
      "/de/growth",
      "/de/checkin",
      "/de/community",
      "/de/messages",
      "/de/projects",
      "/de/notifications",
      "/de/settings",
      "/de/surveys",
      "/de/events",
      "/de/help",
    ],
  },
  {
    key: "student-qa",
    kind: "student",
    username: "qa.mia",
    start: ["/de/today", "/de/programs", "/de/progress", "/de/profile"],
  },
  {
    key: "teacher-demo",
    kind: "adult",
    email: "demo.lehrkraft@demo.reso.invalid",
    start: [
      "/de/teach",
      "/de/teach/classes",
      "/de/teach/students",
      "/de/teach/products",
      "/de/teach/shared",
      "/de/programs",
      "/de/community",
      "/de/messages",
      "/de/projects",
      "/de/events",
      "/de/surveys",
      "/de/profile",
      "/de/licenses",
      "/de/notifications",
    ],
  },
  {
    key: "teacher-qa",
    kind: "adult",
    email: "lehrkraft@qa.reso.invalid",
    start: [
      "/de/teach",
      "/de/teach/classes",
      "/de/projects/new",
      "/de/events/new",
      "/de/surveys/new",
      "/de/community/new",
    ],
  },
  {
    key: "parent-demo",
    kind: "adult",
    email: "demo.eltern@demo.reso.invalid",
    start: [
      "/de/family",
      "/de/family/progress",
      "/de/family/programs",
      "/de/family/children",
      "/de/profile",
      "/de/settings/notifications",
      "/de/licenses",
    ],
  },
  { key: "parent-qa", kind: "adult", email: "eltern@qa.reso.invalid", start: ["/de/family", "/de/family/progress"] },
  {
    key: "private",
    kind: "adult",
    email: "privat@qa.reso.invalid",
    start: ["/de/today", "/de/programs", "/de/progress", "/de/growth", "/de/licenses", "/de/profile", "/de/settings"],
  },
  {
    key: "super-admin",
    kind: "adult",
    email: "super@qa.reso.invalid",
    start: [
      "/de/admin",
      "/de/admin/schools",
      "/de/admin/licenses",
      "/de/admin/users",
      "/de/admin/content",
      "/de/admin/content/media",
      "/de/admin/content/impulses",
      "/de/admin/content/programs/new",
      "/de/admin/support",
      "/de/admin/feedback",
      "/de/admin/settings",
      "/de/admin/integrations",
      "/de/admin/notices",
      "/de/admin/projects",
      "/de/moderation",
      "/de/surveys/new",
      "/de/events/new",
    ],
  },
  { key: "content", kind: "adult", email: "content@qa.reso.invalid", start: ["/de/admin", "/de/admin/content"] },
  {
    key: "support",
    kind: "adult",
    email: "support@qa.reso.invalid",
    start: ["/de/admin", "/de/admin/users", "/de/admin/support"],
  },
  {
    key: "moderator",
    kind: "adult",
    email: "moderation@qa.reso.invalid",
    start: ["/de/admin", "/de/moderation", "/de/community"],
  },
  {
    key: "school-admin",
    kind: "adult",
    email: "schuladmin@qa.reso.invalid",
    start: ["/de/admin", "/de/admin/schools", "/de/admin/notices"],
  },
  {
    key: "license-manager",
    kind: "adult",
    email: "lizenzen@qa.reso.invalid",
    start: ["/de/admin", "/de/admin/licenses", "/de/admin/integrations"],
  },
];

const MAX_PAGES = Number(process.env.WALK_MAX ?? 70);

for (const account of ACCOUNTS) {
  test(`walkthrough ${account.key}`, async ({ page }, info) => {
    const axe = info.project.name === "desktop";
    await login(page, account);
    const seen = new Set<string>();
    const queue = [...account.start];
    const problems: PageProblem[] = [];
    let depth0 = account.start.length;
    while (queue.length && seen.size < MAX_PAGES) {
      const path = queue.shift()!;
      if (seen.has(path)) continue;
      seen.add(path);
      problems.push(...(await checkPage(page, path, axe)));
      // Abgemeldet? Dann ist etwas falsch gelaufen.
      if (/\/login/.test(new URL(page.url()).pathname)) {
        problems.push({ path, problem: "redirected to login" });
        await login(page, account);
      }
      if (depth0-- > 0 || seen.size < MAX_PAGES / 2) {
        for (const link of await internalLinks(page)) if (!seen.has(link)) queue.push(link);
      }
    }
    info.annotations.push({ type: "pages", description: String(seen.size) });
    console.log(`${account.key}: ${seen.size} pages, ${problems.length} problems`);
    report(problems);
  });
}
