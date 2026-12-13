// @vitest-environment node
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";

const css = readFileSync(join(process.cwd(), "src/app/globals.css"), "utf8");
const names = (prefix: string) => [...css.matchAll(new RegExp(`--${prefix}-([\\w-]+):`, "g"))].map((m) => m[1]!);

describe("Tailwind theme tokens", () => {
  it("no utility name is both a colour and a font size (e.g. text-body)", () => {
    const sizes = new Set(names("text"));
    const clash = names("color").filter((c) => sizes.has(c));
    expect(clash).toEqual([]);
  });
});
