import "server-only";
import { z } from "zod";

/**
 * Optionale Integrationen. Alles ist standardmäßig aus: Fehlt eine Konfiguration,
 * funktioniert die App vollständig, nur der jeweilige Kanal bleibt still.
 * Alle Werte sind serverseitig – nie mit NEXT_PUBLIC_ versehen (Ausnahme: öffentlicher VAPID-Schlüssel).
 */

const smtpSchema = z.object({
  host: z.string().min(1),
  port: z.coerce.number().int().min(1).max(65535),
  secure: z.boolean(),
  user: z.string().optional(),
  pass: z.string().optional(),
  from: z.string().min(3),
});
export type SmtpConfig = z.infer<typeof smtpSchema>;

export function getSmtpConfig(): SmtpConfig | null {
  const parsed = smtpSchema.safeParse({
    host: process.env.SMTP_HOST,
    port: process.env.SMTP_PORT ?? "587",
    secure: process.env.SMTP_SECURE === "true",
    user: process.env.SMTP_USER || undefined,
    pass: process.env.SMTP_PASS || undefined,
    from: process.env.SMTP_FROM,
  });
  return parsed.success ? parsed.data : null;
}

const pushSchema = z.object({
  publicKey: z.string().min(40),
  privateKey: z.string().min(20),
  subject: z.string().regex(/^(mailto:|https:\/\/)/),
});
export type PushConfig = z.infer<typeof pushSchema>;

export function getPushConfig(): PushConfig | null {
  const parsed = pushSchema.safeParse({
    publicKey: process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY,
    privateKey: process.env.VAPID_PRIVATE_KEY,
    subject: process.env.VAPID_SUBJECT,
  });
  return parsed.success ? parsed.data : null;
}

/** Geheimnis für den Aufruf der Zeitpläne (`Authorization: Bearer …`), mind. 32 Zeichen. */
export function getCronSecret(): string | null {
  const value = process.env.CRON_SECRET ?? "";
  return value.length >= 32 ? value : null;
}

/** Testmodus für fiktive Käufe – nie in Produktion aktivieren. */
export function isPurchaseTestMode(): boolean {
  return process.env.PURCHASE_TEST_MODE === "true";
}

export type AiConfig = { provider: "anthropic"; apiKey: string; model: string };

/** KI-Anbieter. Ohne Konfiguration ist die KI vollständig aus (Admin-Schalter allein genügt nicht). */
export function getAiConfig(): AiConfig | null {
  if (process.env.AI_PROVIDER !== "anthropic") return null;
  const apiKey = process.env.ANTHROPIC_API_KEY ?? "";
  if (apiKey.length < 20) return null;
  const model = process.env.AI_MODEL?.trim() || "claude-opus-5-5";
  return { provider: "anthropic", apiKey, model };
}

export function integrationStatus() {
  return {
    email: getSmtpConfig() !== null,
    push: getPushConfig() !== null,
    cron: getCronSecret() !== null,
    purchaseTestMode: isPurchaseTestMode(),
    // Die direkte Anbindung an Ablefy ist gesperrt, bis die offizielle Dokumentation vorliegt.
    ablefy: false,
    ai: getAiConfig() !== null,
  };
}
