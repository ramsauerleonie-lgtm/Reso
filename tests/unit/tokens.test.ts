// @vitest-environment node
import { describe, expect, it } from "vitest";
import { deriveKey, signToken, verifyToken } from "@/lib/security/tokens";
import { deriveStudentPassword, isStudentEmail, studentEmail } from "@/lib/auth/student-credentials";

const key = deriveKey("x".repeat(40), "class-join");

describe("signed tokens", () => {
  it("round-trips a payload", () => {
    const token = signToken({ codeId: "a", classId: "b" }, key, 60);
    expect(verifyToken<{ codeId: string }>(token, key)?.codeId).toBe("a");
  });

  it("rejects tampered payloads", () => {
    const token = signToken({ classId: "b" }, key, 60);
    const [body, sig] = token.split(".");
    const forged = Buffer.from(JSON.stringify({ classId: "evil", exp: 9999999999 })).toString("base64url");
    expect(verifyToken(`${forged}.${sig}`, key)).toBeNull();
    expect(verifyToken(`${body}.${sig}x`, key)).toBeNull();
    expect(verifyToken(`${body}`, key)).toBeNull();
    expect(verifyToken(`${body}.${sig}.extra`, key)).toBeNull();
  });

  it("rejects expired tokens and tokens signed for another purpose", () => {
    const now = Date.now();
    const token = signToken({ a: 1 }, key, 60, now);
    expect(verifyToken(token, key, now + 61_000)).toBeNull();
    expect(verifyToken(token, deriveKey("x".repeat(40), "other"))).toBeNull();
  });

  it("handles missing input", () => {
    expect(verifyToken(undefined, key)).toBeNull();
    expect(verifyToken("", key)).toBeNull();
  });
});

describe("student credentials", () => {
  it("derives a stable password that depends on pepper, account and PIN", () => {
    const a = deriveStudentPassword("p".repeat(40), "user-1", "482915");
    expect(a).toBe(deriveStudentPassword("p".repeat(40), "user-1", "482915"));
    expect(a).not.toBe(deriveStudentPassword("p".repeat(40), "user-1", "482916"));
    expect(a).not.toBe(deriveStudentPassword("p".repeat(40), "user-2", "482915"));
    expect(a).not.toBe(deriveStudentPassword("q".repeat(40), "user-1", "482915"));
    expect(a.length).toBeGreaterThanOrEqual(40);
    expect(a).not.toContain("482915");
  });

  it("uses a reserved, non-deliverable email domain", () => {
    expect(studentEmail("Mia.Sonne")).toBe("mia.sonne@students.reso.invalid");
    expect(isStudentEmail("x@students.reso.invalid")).toBe(true);
    expect(isStudentEmail("x@example.com")).toBe(false);
  });
});
