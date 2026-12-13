import "server-only";
import { createHmac, timingSafeEqual } from "node:crypto";

/**
 * Kurzlebige, signierte Tokens (HMAC-SHA-256) für mehrstufige Abläufe,
 * z. B. den Klassenbeitritt. Inhalt ist lesbar, aber nicht fälschbar –
 * daher keine Geheimnisse hineinschreiben.
 */
export function deriveKey(secret: string, purpose: string): Buffer {
  return createHmac("sha256", secret).update(`reso:${purpose}`).digest();
}

export function hmacHex(key: Buffer | string, data: string): string {
  return createHmac("sha256", key).update(data).digest("hex");
}

export function signToken<T extends object>(payload: T, key: Buffer, ttlSeconds: number, now = Date.now()): string {
  const body = Buffer.from(JSON.stringify({ ...payload, exp: Math.floor(now / 1000) + ttlSeconds })).toString(
    "base64url",
  );
  const sig = createHmac("sha256", key).update(body).digest("base64url");
  return `${body}.${sig}`;
}

export function verifyToken<T extends object>(token: string | undefined, key: Buffer, now = Date.now()): T | null {
  if (!token) return null;
  const [body, sig, extra] = token.split(".");
  if (!body || !sig || extra !== undefined) return null;
  const expected = createHmac("sha256", key).update(body).digest();
  const given = Buffer.from(sig, "base64url");
  if (given.length !== expected.length || !timingSafeEqual(given, expected)) return null;
  try {
    const data = JSON.parse(Buffer.from(body, "base64url").toString("utf8")) as T & { exp?: number };
    if (typeof data.exp !== "number" || data.exp * 1000 < now) return null;
    return data;
  } catch {
    return null;
  }
}
