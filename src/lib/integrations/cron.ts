import "server-only";
import { createHash, timingSafeEqual } from "node:crypto";
import { createSupabaseAdminClient } from "@/lib/supabase/admin";
import { getCronSecret } from "./config";
import { dispatchEmails, dispatchPush } from "./dispatch";

export const CRON_JOBS = ["dispatch", "scheduled", "cleanup"] as const;
export type CronJob = (typeof CRON_JOBS)[number];

export function isCronJob(value: string): value is CronJob {
  return (CRON_JOBS as readonly string[]).includes(value);
}

/** Vergleicht `Authorization: Bearer <CRON_SECRET>` in konstanter Zeit. Ohne Geheimnis: immer abgelehnt. */
export function isAuthorizedCron(header: string | null, secret = getCronSecret()): boolean {
  if (!secret || !header?.startsWith("Bearer ")) return false;
  const given = createHash("sha256").update(header.slice(7)).digest();
  const expected = createHash("sha256").update(secret).digest();
  return timingSafeEqual(given, expected);
}

const SUPPORT_BUCKET = "support-attachments";

/**
 * Zeitpläne (z. B. per Plattform-Cron):
 *   dispatch   alle 5–15 Minuten – E-Mail/Push versenden
 *   scheduled  stündlich – Lizenzablauf, Termin-Erinnerungen, neue Module, danach Versand
 *   cleanup    täglich – alte Hinweise, Versandprotokoll, abgelaufene Support-Anhänge
 */
export async function runCronJob(job: CronJob): Promise<Record<string, unknown>> {
  const admin = createSupabaseAdminClient();
  if (job === "dispatch") {
    return { email: await dispatchEmails(), push: await dispatchPush() };
  }
  if (job === "scheduled") {
    const { data, error } = await admin.rpc("run_scheduled_jobs");
    if (error) throw new Error("run_scheduled_jobs failed");
    return { jobs: data, email: await dispatchEmails(), push: await dispatchPush() };
  }
  const { data: cleaned, error } = await admin.rpc("cleanup_notifications");
  if (error) throw new Error("cleanup_notifications failed");
  const { data: files } = await admin.rpc("collect_expired_support_files");
  const paths = (files ?? []).map((f) => f.storage_path).filter(Boolean);
  let removed = 0;
  for (let i = 0; i < paths.length; i += 100) {
    const { data } = await admin.storage.from(SUPPORT_BUCKET).remove(paths.slice(i, i + 100));
    removed += data?.length ?? 0;
  }
  return { cleaned, supportFiles: { expired: paths.length, removed } };
}
