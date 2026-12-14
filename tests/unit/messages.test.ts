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
    // Argumentnamen eines ICU-Textes; Zweige von select/plural ({x, select, a {…}})
    // sind Texte, keine Argumente, und werden rekursiv durchsucht.
    const closing = (s: string, from: number) => {
      let depth = 1;
      let j = from;
      while (j < s.length && depth > 0) {
        if (s[j] === "{") depth++;
        else if (s[j] === "}") depth--;
        j++;
      }
      return j;
    };
    const args = (s: string, out = new Set<string>()): Set<string> => {
      for (let i = s.indexOf("{"); i !== -1;) {
        const end = closing(s, i + 1);
        const [name, type, ...rest] = s.slice(i + 1, end - 1).split(",");
        out.add(`{${name!.trim()}}`);
        if (type && /select|plural/.test(type)) {
          const body = rest.join(",");
          for (let k = body.indexOf("{"); k !== -1;) {
            const e = closing(body, k + 1);
            args(body.slice(k + 1, e - 1), out);
            k = body.indexOf("{", e);
          }
        }
        i = s.indexOf("{", end);
      }
      return out;
    };
    const vars = (s: string) => [...args(s)].sort();
    for (const [k, v] of Object.entries(fde)) {
      if (typeof v === "string") expect(vars(String(fen[k])), k).toEqual(vars(v));
    }
  });
});
