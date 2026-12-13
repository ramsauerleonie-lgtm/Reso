import { describe, expect, it } from "vitest";
import {
  buildPreview,
  guessMapping,
  parseCsv,
  suggestUsername,
  toCsv,
  usernameBase,
} from "@/features/students/import-utils";
import { usernameSchema } from "@/lib/validation/auth";
import { createLicenseSchema, classFormSchema, importRequestSchema } from "@/lib/validation/school";

describe("parseCsv", () => {
  it("detects semicolons (German Excel) and strips the BOM", () => {
    expect(parseCsv("﻿Anzeigename;Benutzername\r\nMia K.;mia.k\r\n")).toEqual([
      ["Anzeigename", "Benutzername"],
      ["Mia K.", "mia.k"],
    ]);
  });
  it("handles commas, quotes, escaped quotes and empty lines", () => {
    expect(parseCsv('name,login\n"Lee, Jo","j""o"\n\n,\n')).toEqual([
      ["name", "login"],
      ["Lee, Jo", 'j"o'],
    ]);
  });
});

describe("guessMapping", () => {
  it("finds known headers", () => {
    expect(guessMapping(["Klasse", "Benutzername (optional)", "Anzeigename"])).toEqual({
      mapping: { displayName: 2, username: 1 },
      hasHeader: true,
    });
  });
  it("assumes data without a header", () => {
    expect(guessMapping(["Mia K."])).toEqual({ mapping: { displayName: 0, username: null }, hasHeader: false });
  });
});

describe("buildPreview", () => {
  const rows = [
    ["Anzeigename", "Benutzername"],
    ["Mia K.", ""],
    ["mia k.", ""],
    ["", "x"],
    ["Tom", "Tom B"],
    ["Ada", "ada.l"],
    ["Ben", "ben.z"],
    ["x".repeat(61), ""],
  ];
  const { rows: preview } = buildPreview(rows, { displayName: 0, username: 1 }, true, {
    displayNames: ["Ada"],
    usernames: ["ben.z"],
  });
  it("numbers rows like the file (header = row 1)", () => {
    expect(preview[0]).toMatchObject({ row: 2, displayName: "Mia K.", status: "ok" });
  });
  it("flags duplicates within the file and against the class", () => {
    expect(preview.find((r) => r.row === 3)).toMatchObject({ status: "duplicate", issue: "duplicateName" });
    expect(preview.find((r) => r.row === 6)).toMatchObject({ status: "duplicate", issue: "duplicateName" });
    expect(preview.find((r) => r.row === 7)).toMatchObject({ status: "duplicate", issue: "duplicateUsername" });
  });
  it("validates names and usernames", () => {
    expect(preview.find((r) => r.row === 4)).toMatchObject({ status: "error", issue: "required" });
    expect(preview.find((r) => r.row === 5)).toMatchObject({ status: "error", issue: "usernameInvalid" });
    expect(preview.find((r) => r.row === 8)).toMatchObject({ status: "error", issue: "tooLong" });
  });
  it("caps the number of rows", () => {
    const many = Array.from({ length: 250 }, (_, i) => [`Kind ${i}`]);
    const result = buildPreview(many, { displayName: 0, username: null }, false, { displayNames: [], usernames: [] });
    expect(result.rows).toHaveLength(200);
    expect(result.truncated).toBe(true);
  });
});

describe("usernames", () => {
  it("transliterates and produces valid usernames", () => {
    expect(usernameBase("Jürgen Öz")).toBe("juergen.oez");
    expect(usernameBase("Groß Ähre")).toBe("gross.aehre");
    expect(usernameBase("李")).toBe("schueler");
    for (const name of ["Mia", "A", "Élodie Ñúñez", "x".repeat(60), "  "]) {
      expect(usernameSchema.safeParse(suggestUsername(name)).success).toBe(true);
    }
  });
});

describe("toCsv", () => {
  it("adds a BOM, uses semicolons and neutralises formulas", () => {
    expect(
      toCsv([
        ["Name", "Code"],
        ["=HYPERLINK(1)", 'a;"b"'],
      ]),
    ).toBe('﻿Name;Code\r\n\'=HYPERLINK(1);"a;""b"""\r\n');
  });
});

describe("school schemas", () => {
  it("rejects an end date before the start date", () => {
    const r = classFormSchema.safeParse({
      name: "7a",
      gradeLabel: "",
      schoolYear: "",
      startsOn: "2027-01-01",
      endsOn: "2026-01-01",
    });
    expect(r.success).toBe(false);
    expect(r.error?.issues[0]?.path).toEqual(["endsOn"]);
  });
  it("requires the holder of a license", () => {
    const base = {
      productId: crypto.randomUUID(),
      startsOn: "",
      durationMonths: "12",
      maxSeats: "",
      purchaseReference: "",
      notes: "",
    };
    expect(createLicenseSchema.safeParse({ ...base, holderType: "school", schoolId: "", userEmail: "" }).success).toBe(
      false,
    );
    expect(
      createLicenseSchema.safeParse({ ...base, holderType: "user", schoolId: "", userEmail: "a@example.test" }).success,
    ).toBe(true);
  });
  it("limits import size", () => {
    const rows = Array.from({ length: 201 }, (_, i) => ({ row: i + 2, displayName: `K${i}`, username: "" }));
    expect(importRequestSchema.safeParse({ classId: crypto.randomUUID(), source: "csv", rows }).success).toBe(false);
  });
});
