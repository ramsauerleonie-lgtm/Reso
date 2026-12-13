import "server-only";
import { headers } from "next/headers";
import { getServerEnv } from "@/lib/env.server";
import { deriveKey, hmacHex } from "./tokens";

/**
 * Pseudonymer Schlüssel der anfragenden Verbindung für Rate-Limits.
 * Die IP-Adresse wird nie gespeichert, nur ein HMAC davon.
 * Hinweis: x-forwarded-for ist nur hinter einem vertrauenswürdigen Proxy
 * (z. B. Vercel) zuverlässig – siehe SECURITY.md.
 */
export async function getClientKey(): Promise<string> {
  const h = await headers();
  const forwarded = h.get("x-forwarded-for")?.split(",")[0]?.trim();
  const ip = forwarded || h.get("x-real-ip") || "unknown";
  return hmacHex(deriveKey(getServerEnv().APP_SECRET, "client-key"), ip).slice(0, 32);
}
