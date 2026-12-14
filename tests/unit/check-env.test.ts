// @vitest-environment node
import { spawnSync } from "node:child_process";
import { mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { afterAll, describe, expect, it } from "vitest";

const dir = mkdtempSync(path.join(tmpdir(), "reso-env-"));
afterAll(() => rmSync(dir, { recursive: true, force: true }));

const SECRET = "Zx9-production-like-secret-value-0123456789";
const good: Record<string, string> = {
  NEXT_PUBLIC_SITE_URL: "https://reso.intern.invalid",
  NEXT_PUBLIC_SUPABASE_URL: "https://abc.supabase.co",
  NEXT_PUBLIC_SUPABASE_ANON_KEY: "anon-key-aaaaaaaaaaaaaaaaaaaa",
  SUPABASE_SERVICE_ROLE_KEY: `service-${SECRET}`,
  APP_SECRET: `app-${SECRET}`,
  STUDENT_PASSWORD_PEPPER: `pepper-${SECRET}`,
  CRON_SECRET: `cron-${SECRET}`,
  PRIVATE_CONTENT_KEYS: `k1:${Buffer.alloc(32, 7).toString("base64")}`,
  PURCHASE_TEST_MODE: "false",
};

function check(env: Record<string, string>) {
  const file = path.join(dir, `${Math.random().toString(36).slice(2)}.env`);
  writeFileSync(
    file,
    Object.entries(env)
      .map(([k, v]) => `${k}=${v}`)
      .join("\n"),
  );
  const r = spawnSync(process.execPath, ["scripts/check-env.mjs", file], { encoding: "utf8" });
  return { code: r.status, out: r.stdout };
}

describe("check-env", () => {
  it("accepts a complete production configuration", () => {
    const r = check(good);
    expect(r.out).toContain("Keine Fehler");
    expect(r.code).toBe(0);
  });

  it.each([
    ["http instead of https", { NEXT_PUBLIC_SITE_URL: "http://reso.intern.invalid" }, "NEXT_PUBLIC_SITE_URL"],
    ["short secret", { APP_SECRET: "short" }, "APP_SECRET"],
    ["test value", { CRON_SECRET: "stack-only-cron-secret-0123456789abcdef" }, "Testwert"],
    ["test purchase mode", { PURCHASE_TEST_MODE: "true" }, "PURCHASE_TEST_MODE"],
    ["broken key ring", { PRIVATE_CONTENT_KEYS: "k1:dG9vLXNob3J0" }, "PRIVATE_CONTENT_KEYS"],
    ["test key ring", { PRIVATE_CONTENT_KEYS: `e2e:${Buffer.alloc(32, 1).toString("base64")}` }, "Testschlüssel"],
    ["reused secret", { CRON_SECRET: `app-${SECRET}` }, "sind gleich"],
    ["public secret", { NEXT_PUBLIC_SERVICE_ROLE_KEY: "x" }, "NEXT_PUBLIC_"],
    ["half SMTP", { SMTP_HOST: "smtp.example.invalid" }, "SMTP"],
  ])("rejects %s", (_name, override, message) => {
    const r = check({ ...good, ...override });
    expect(r.code).toBe(1);
    expect(r.out).toContain(message);
  });

  it("never prints values", () => {
    const r = check({ ...good, APP_SECRET: "short" });
    for (const value of Object.values(good)) if (value.length > 8) expect(r.out).not.toContain(value);
    expect(r.out).not.toContain("short");
  });
});
