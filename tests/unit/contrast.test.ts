// @vitest-environment node
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";

/** WCAG 2.2 AA contrast checks on the real token file (light and dark). */
const css = readFileSync(join(process.cwd(), "src/styles/tokens.css"), "utf8");

function block(selector: string) {
  const start = css.indexOf(selector + " {");
  return css.slice(start, css.indexOf("\n}", start));
}
function vars(text: string) {
  const out: Record<string, string> = {};
  for (const m of text.matchAll(/(--[\w-]+):\s*([^;]+);/g)) out[m[1]!] = m[2]!.trim();
  return out;
}
const light = vars(block(":root"));
const dark = { ...light, ...vars(block(".dark")) };

function resolve(map: Record<string, string>, name: string): string {
  let v = map[name]!;
  for (let i = 0; i < 5 && v?.startsWith("var("); i++) v = map[v.slice(4, -1)]!;
  return v;
}
function luminance(hex: string) {
  const n = hex.replace("#", "");
  const [r, g, b] = [0, 2, 4]
    .map((i) => parseInt(n.slice(i, i + 2), 16) / 255)
    .map((c) => (c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4));
  return 0.2126 * r! + 0.7152 * g! + 0.0722 * b!;
}
function ratio(a: string, b: string) {
  const [l1, l2] = [luminance(a), luminance(b)].sort((x, y) => y - x);
  return (l1! + 0.05) / (l2! + 0.05);
}

const TEXT_PAIRS: [string, string][] = [
  ["--foreground", "--background"],
  ["--foreground", "--surface"],
  ["--foreground-body", "--surface"],
  ["--foreground-body", "--background"],
  ["--foreground-body", "--track"],
  ["--foreground-muted", "--surface"],
  ["--foreground-muted", "--background"],
  ["--foreground-muted", "--surface-muted"],
  ["--primary-foreground", "--primary"],
  ["--accent-foreground", "--accent"],
  ["--danger", "--surface"],
  ["--success", "--surface"],
  ["--success", "--success-surface"],
  ["--danger", "--danger-surface"],
  ["--foreground-body", "--warning-surface"],
  ["--foreground-body", "--surface-muted"],
  ["--foreground", "--surface-selected"],
  ["--foreground", "--warning-surface"],
];

describe.each([
  ["light", light],
  ["dark", dark],
])("contrast (%s)", (_mode, map) => {
  it.each(TEXT_PAIRS)("%s on %s ≥ 4.5:1", (fg, bg) => {
    expect(ratio(resolve(map, fg), resolve(map, bg))).toBeGreaterThanOrEqual(4.5);
  });
  it.each([
    ["--border-input", "--surface"],
    ["--border-input", "--background"],
    ["--accent", "--surface"],
    ["--ring-progress", "--ring-track"],
  ])("UI boundary %s on %s ≥ 3:1 (WCAG 1.4.11)", (fg, bg) => {
    expect(ratio(resolve(map, fg), resolve(map, bg))).toBeGreaterThanOrEqual(3);
  });
  it("focus ring on background ≥ 3:1 (non-text)", () => {
    expect(ratio(resolve(map, "--ring"), resolve(map, "--background"))).toBeGreaterThanOrEqual(3);
  });
});
