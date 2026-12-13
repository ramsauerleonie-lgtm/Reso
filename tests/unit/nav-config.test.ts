import { describe, expect, it } from "vitest";
import { PRIMARY_NAV, isActive } from "@/components/layout/nav-config";
import { ROLES } from "@/lib/roles";
import de from "../../messages/de.json";

describe("navigation", () => {
  it.each(ROLES)("%s has exactly five tabs with translations", (role) => {
    const items = PRIMARY_NAV[role];
    expect(items).toHaveLength(5);
    for (const i of items) expect((de.nav as Record<string, string>)[i.key], i.key).toBeTruthy();
    expect(new Set(items.map((i) => i.href)).size).toBe(5);
  });

  it("student tabs follow the approved design order", () => {
    expect(PRIMARY_NAV.student.map((i) => i.key)).toEqual(["today", "programs", "library", "progress", "profile"]);
  });

  it("teacher tabs follow the master prompt", () => {
    expect(PRIMARY_NAV.teacher.map((i) => i.key)).toEqual(["overview", "classes", "students", "products", "profile"]);
  });

  it("root items only match exactly", () => {
    const items = PRIMARY_NAV.teacher;
    const overview = items[0]!;
    const classes = items[1]!;
    expect(isActive(overview, "/teach", items)).toBe(true);
    expect(isActive(overview, "/teach/classes", items)).toBe(false);
    expect(isActive(classes, "/teach/classes/abc", items)).toBe(true);
  });

  it("does not match by plain prefix", () => {
    const items = PRIMARY_NAV.student;
    expect(isActive(items[1]!, "/programs-archive", items)).toBe(false);
  });
});
