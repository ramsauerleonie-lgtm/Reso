import { z } from "zod";

/**
 * Öffentliche Konfiguration (darf im Browser landen).
 * Fehlen die Supabase-Werte, läuft die App im Modus „nicht verbunden“.
 */
const publicSchema = z.object({
  NEXT_PUBLIC_SUPABASE_URL: z.url(),
  NEXT_PUBLIC_SUPABASE_ANON_KEY: z.string().min(20),
});

export type PublicSupabaseEnv = { url: string; anonKey: string };

export function getPublicSupabaseEnv(): PublicSupabaseEnv | null {
  const parsed = publicSchema.safeParse({
    // Direkter Zugriff, damit Next.js die Werte zur Build-Zeit einsetzen kann.
    NEXT_PUBLIC_SUPABASE_URL: process.env.NEXT_PUBLIC_SUPABASE_URL,
    NEXT_PUBLIC_SUPABASE_ANON_KEY: process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY,
  });
  if (!parsed.success) return null;
  return { url: parsed.data.NEXT_PUBLIC_SUPABASE_URL, anonKey: parsed.data.NEXT_PUBLIC_SUPABASE_ANON_KEY };
}

export function isSupabaseConfigured(): boolean {
  return getPublicSupabaseEnv() !== null;
}

/** Basis-URL für Links in E-Mails. Nie aus dem Host-Header ableiten. */
export function getSiteUrl(): string {
  const raw = process.env.NEXT_PUBLIC_SITE_URL ?? "http://localhost:3000";
  return raw.replace(/\/+$/, "");
}
