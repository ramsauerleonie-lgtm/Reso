import { describe, expect, it } from "vitest";
import { toAppRoles } from "@/lib/roles";
import { roleForPath } from "@/features/app/role-for-path";

describe("toAppRoles", () => {
  it("maps database roles to app roles in priority order", () => {
    expect(toAppRoles(["student"])).toEqual(["student"]);
    expect(toAppRoles(["private_participant"])).toEqual(["private"]);
    expect(toAppRoles(["parent", "teacher"])).toEqual(["teacher", "parent"]);
    expect(toAppRoles(["support", "teacher"])).toEqual(["admin", "teacher"]);
    expect(toAppRoles([])).toEqual([]);
    expect(toAppRoles(["unknown"])).toEqual([]);
  });
});

describe("roleForPath", () => {
  it("uses the area role only if the person has it", () => {
    expect(roleForPath("/teach/classes", ["teacher", "parent"])).toBe("teacher");
    expect(roleForPath("/family", ["teacher", "parent"])).toBe("parent");
    expect(roleForPath("/admin", ["teacher"])).toBe("teacher");
  });

  it("uses the learner navigation on learning pages", () => {
    expect(roleForPath("/today", ["student"])).toBe("student");
    expect(roleForPath("/programs", ["parent", "private"])).toBe("private");
    expect(roleForPath("/profile", ["parent", "private"])).toBe("parent");
  });
});
