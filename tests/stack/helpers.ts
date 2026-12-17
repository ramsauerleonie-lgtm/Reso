import AxeBuilder from "@axe-core/playwright";
import { expect, type Page } from "@playwright/test";

// Lokaler Stapel: fest; gegen das Supabase-Testprojekt per Umgebungsvariable (nie einchecken).
export const QA_PASSWORD = process.env.QA_PASSWORD ?? "Reso-QA-2026!";
export const QA_PIN = "482916";

export type Account =
  | { key: string; kind: "adult"; email: string; start: string[] }
  | { key: string; kind: "student"; username: string; start: string[] };

export async function login(page: Page, account: Account) {
  if (account.kind === "adult") {
    await page.goto("/de/login", { waitUntil: "networkidle" });
    await page.getByLabel("E-Mail-Adresse").fill(account.email);
    await page.getByLabel("Passwort", { exact: true }).fill(QA_PASSWORD);
  } else {
    await page.goto("/de/login/student", { waitUntil: "networkidle" });
    await page.getByLabel("Benutzername").fill(account.username);
    await page.getByLabel("PIN", { exact: true }).fill(QA_PIN);
  }
  await page.getByRole("button", { name: "Anmelden" }).click();
  await page.waitForURL((url) => !/\/login/.test(url.pathname), { timeout: 30_000 });
}

/** Bekannte, erwartete Meldungen des lokalen Stapels (kein Storage/Realtime). */
const IGNORED_CONSOLE = [
  /realtime/i,
  /websocket/i,
  /storage/i,
  /Download the React DevTools/i,
  /\[HMR\]/,
  /\[Fast Refresh\]/,
];

export type PageProblem = { path: string; problem: string };

export async function checkPage(page: Page, path: string, axe: boolean): Promise<PageProblem[]> {
  const problems: PageProblem[] = [];
  const consoleErrors: string[] = [];
  const onConsole = (msg: { type(): string; text(): string }) => {
    if (msg.type() === "error" && !IGNORED_CONSOLE.some((r) => r.test(msg.text()))) consoleErrors.push(msg.text());
  };
  const onPageError = (err: Error) => consoleErrors.push(`pageerror: ${err.message}`);
  page.on("console", onConsole);
  page.on("pageerror", onPageError);
  try {
    const response = await page.goto(path, { waitUntil: "networkidle", timeout: 90_000 });
    const status = response?.status() ?? 0;
    if (status >= 500) problems.push({ path, problem: `HTTP ${status}` });
    if (await page.getByText("Etwas ist schiefgelaufen").filter({ visible: true }).count()) {
      problems.push({ path, problem: "error boundary" });
    }
    // Verlinkte Seiten dürfen nie „nicht gefunden“ zeigen (Status ist wegen Streaming trotzdem 200).
    if (await page.getByText("Diese Seite gibt es nicht").filter({ visible: true }).count()) {
      problems.push({ path, problem: "not found page" });
    }
    if (await page.locator("nextjs-portal").count()) {
      const text = await page
        .locator("nextjs-portal")
        .innerText()
        .catch(() => "");
      if (/error/i.test(text)) problems.push({ path, problem: `dev overlay: ${text.slice(0, 300)}` });
    }
    if (await page.getByText("[object Object]").count()) problems.push({ path, problem: "[object Object] rendered" });
    const missing = await page.locator("body").innerText();
    const keyLike = missing
      .match(/\b[a-z]+(?:\.[a-zA-Z]+){2,}\b/g)
      ?.filter((k) => !k.includes("reso.invalid") && !/^\w+\.(de|at|com|org|test|invalid)$/.test(k));
    if (keyLike?.length)
      problems.push({ path, problem: `untranslated keys? ${[...new Set(keyLike)].slice(0, 5).join(", ")}` });
    if (axe) {
      type AxePage = ConstructorParameters<typeof AxeBuilder>[0]["page"];
      const results = await new AxeBuilder({ page: page as unknown as AxePage })
        .withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa"])
        .analyze();
      for (const v of results.violations) {
        problems.push({
          path,
          problem: `axe ${v.id} (${v.impact}): ${v.nodes
            .slice(0, 3)
            .map((n) => n.target.join(" "))
            .join(" | ")}`,
        });
      }
    }
  } catch (e) {
    problems.push({ path, problem: `navigation failed: ${(e as Error).message.split("\n")[0]}` });
  } finally {
    page.off("console", onConsole);
    page.off("pageerror", onPageError);
  }
  for (const c of consoleErrors) problems.push({ path, problem: `console: ${c.slice(0, 300)}` });
  return problems;
}

/** Interne App-Links der aktuellen Seite (ohne Abmelden, Downloads, API). */
export async function internalLinks(page: Page): Promise<string[]> {
  const hrefs = await page
    .locator("a[href^='/de/']")
    .evaluateAll((els) => els.map((e) => (e as HTMLAnchorElement).getAttribute("href") ?? ""));
  return [
    ...new Set(
      hrefs
        .map((h) => h.split("#")[0])
        .filter((h) => h && !/logout|signout|\/api\/|\.ics|download|\/design-system|\/login|\/register|\/join/.test(h)),
    ),
  ];
}

/** Fasst gleiche Probleme zusammen (erste Zeile) und nennt bis zu drei betroffene Pfade. */
export function report(problems: PageProblem[]) {
  const grouped = new Map<string, string[]>();
  for (const p of problems) {
    const key = p.problem.split("\n")[0].slice(0, 240);
    grouped.set(key, [...(grouped.get(key) ?? []), p.path]);
  }
  const lines = [...grouped].map(
    ([k, paths]) => `${k}  ⟵ ${paths.slice(0, 3).join(", ")}${paths.length > 3 ? ` (+${paths.length - 3})` : ""}`,
  );
  expect(lines).toEqual([]);
}
