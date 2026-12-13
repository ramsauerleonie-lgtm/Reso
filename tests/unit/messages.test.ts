import { describe, expect, it } from "vitest";
import de from "../../messages/de.json";
import en from "../../messages/en.json";

type Tree = { [k: string]: unknown };

function flatten(obj: unknown, prefix = ""): Record<string, unknown> {
  if (Array.isArray(obj)) return { [prefix]: obj.length };
  if (obj && typeof obj === "object") {
    return Object.entries(obj as Tree).reduce<Record<string, unknown>>(
      (acc, [k, v]) => ({ ...acc, ...flatten(v, prefix ? `${prefix}.${k}` : k) }),
      {},
    );
  }
  return { [prefix]: obj };
}

describe("translations", () => {
  const fde = flatten(de);
  const fen = flatten(en);

  it("German and English have exactly the same keys", () => {
    expect(Object.keys(fen).sort()).toEqual(Object.keys(fde).sort());
  });

  it("arrays have the same length in both languages", () => {
    for (const [k, v] of Object.entries(fde)) if (typeof v === "number") expect(fen[k], k).toBe(v);
  });

  it("no empty strings", () => {
    for (const [k, v] of [...Object.entries(fde), ...Object.entries(fen)]) {
      if (typeof v === "string") expect(v.trim(), k).not.toBe("");
    }
  });

  it("placeholders match between languages", () => {
    const vars = (s: string) => (s.match(/\{\w+\}/g) ?? []).sort();
    for (const [k, v] of Object.entries(fde)) {
      if (typeof v === "string") expect(vars(String(fen[k])), k).toEqual(vars(v));
    }
  });
});
