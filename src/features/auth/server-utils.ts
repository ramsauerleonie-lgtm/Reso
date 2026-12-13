import "server-only";
import { routing, type AppLocale } from "@/i18n/routing";
import { isSupabaseConfigured } from "@/lib/env";
import { isServerConfigured } from "@/lib/env.server";
import { createSupabaseAdminClient } from "@/lib/supabase/admin";

export function readLocale(formData: FormData): AppLocale {
  const value = formData.get("locale");
  return routing.locales.includes(value as AppLocale) ? (value as AppLocale) : routing.defaultLocale;
}

export function readString(formData: FormData, key: string): string {
  const value = formData.get(key);
  return typeof value === "string" ? value : "";
}

export function isFullyConfigured(): boolean {
  return isSupabaseConfigured() && isServerConfigured();
}

export type LimitRule = { bucket: string; subject: string; max: number; windowSeconds: number };

/**
 * Rate-Limits über die Datenbank (gemeinsam für alle Server-Instanzen).
 * "ok" = erlaubt, "limited" = Limit erreicht, "unavailable" = Prüfung nicht
 * möglich (dann wird die Aktion aus Sicherheitsgründen abgebrochen).
 */
export async function checkRateLimits(...rules: LimitRule[]): Promise<"ok" | "limited" | "unavailable"> {
  const admin = createSupabaseAdminClient();
  for (const rule of rules) {
    const { data, error } = await admin.rpc("rate_limit_hit", {
      p_bucket: rule.bucket,
      p_subject: rule.subject,
      p_max: rule.max,
      p_window_seconds: rule.windowSeconds,
    });
    if (error) {
      console.error("rate limit check failed", error.code ?? error.message);
      return "unavailable";
    }
    if (data !== true) return "limited";
  }
  return "ok";
}

/** Formularfehler für ein fehlgeschlagenes Rate-Limit, sonst null. */
export function limitError(result: "ok" | "limited" | "unavailable", locked = "rateLimited"): string | null {
  if (result === "ok") return null;
  return result === "limited" ? locked : "generic";
}
