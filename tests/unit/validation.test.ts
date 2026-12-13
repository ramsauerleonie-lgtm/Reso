import { describe, expect, it } from "vitest";
import {
  classCodeSchema,
  invitationCodeSchema,
  normalizeCode,
  passwordSchema,
  pinSchema,
  registerSchema,
  safeNextPath,
  studentProfileSchema,
  toFieldErrors,
  usernameSchema,
} from "@/lib/validation/auth";

describe("codes", () => {
  it("normalises case, spaces and separators", () => {
    expect(normalizeCode(" abcd-efgh ")).toBe("ABCDEFGH");
    expect(classCodeSchema.parse("abcd efgh")).toBe("ABCDEFGH");
  });

  it("rejects wrong length and ambiguous characters", () => {
    expect(classCodeSchema.safeParse("ABC").success).toBe(false);
    expect(classCodeSchema.safeParse("ABCDEFG0").success).toBe(false); // 0 is not in the alphabet
    expect(classCodeSchema.safeParse("ABCDEFGI").success).toBe(false); // I is not in the alphabet
    expect(invitationCodeSchema.safeParse("ABCD-EFGH-JKLM").success).toBe(true);
  });
});

describe("PIN", () => {
  it.each(["000000", "111111", "123456", "654321", "345678", "987654"])("rejects trivial PIN %s", (pin) => {
    expect(pinSchema.safeParse(pin).success).toBe(false);
  });
  it.each(["12345", "1234567", "12a456"])("rejects malformed PIN %s", (pin) => {
    expect(pinSchema.safeParse(pin).success).toBe(false);
  });
  it("accepts a non-trivial 6-digit PIN", () => {
    expect(pinSchema.safeParse("482915").success).toBe(true);
  });
});

describe("usernames and passwords", () => {
  it("lower-cases usernames and restricts characters", () => {
    expect(usernameSchema.parse(" Mia.Sonne ")).toBe("mia.sonne");
    expect(usernameSchema.safeParse("ab").success).toBe(false);
    expect(usernameSchema.safeParse("mia sonne").success).toBe(false);
    expect(usernameSchema.safeParse(".mia").success).toBe(false);
  });

  it("requires 10+ characters with letters and digits", () => {
    expect(passwordSchema.safeParse("short1").success).toBe(false);
    expect(passwordSchema.safeParse("onlyletterslong").success).toBe(false);
    expect(passwordSchema.safeParse("1234567890").success).toBe(false);
    expect(passwordSchema.safeParse("Bergblick2026").success).toBe(true);
  });
});

describe("form schemas", () => {
  it("reports mismatching confirmations on the confirmation field", () => {
    const result = studentProfileSchema.safeParse({
      alias: "Mia",
      username: "mia.s",
      pin: "482915",
      pinConfirm: "482916",
    });
    expect(result.success).toBe(false);
    if (!result.success) expect(toFieldErrors(result.error)).toEqual({ pinConfirm: "pinMismatch" });
  });

  it("does not accept teacher/admin as self-chosen roles except via invitation", () => {
    const base = {
      displayName: "Kim",
      email: "kim@example.test",
      password: "Bergblick2026",
      passwordConfirm: "Bergblick2026",
      acceptTerms: "on",
    };
    expect(registerSchema.safeParse({ ...base, signupRole: "super_admin" }).success).toBe(false);
    expect(registerSchema.safeParse({ ...base, signupRole: "parent" }).success).toBe(true);
    expect(registerSchema.safeParse({ ...base, signupRole: "parent", acceptTerms: undefined }).success).toBe(false);
  });
});

describe("safeNextPath", () => {
  it.each([
    ["/teach/classes", "/teach/classes"],
    ["//evil.example", "/"],
    ["https://evil.example", "/"],
    ["/\\evil.example", "/"],
    ["", "/"],
    [null, "/"],
  ])("%s → %s", (input, expected) => {
    expect(safeNextPath(input)).toBe(expected);
  });
});

describe("confirmation fields", () => {
  it("reports a mismatch even when other fields are still invalid", () => {
    const result = registerSchema.safeParse({
      displayName: "",
      email: "kim@example.test",
      password: "Bergblick2026",
      passwordConfirm: "Bergblick2027",
      signupRole: "parent",
    });
    expect(result.success).toBe(false);
    if (!result.success) {
      const errors = toFieldErrors(result.error);
      expect(errors.passwordConfirm).toBe("passwordMismatch");
      expect(errors.acceptTerms).toBe("acceptRequired");
      expect(errors.displayName).toBe("required");
    }
  });
});
