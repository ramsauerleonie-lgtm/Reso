import { NextResponse, type NextRequest } from "next/server";
import { isSupabaseConfigured } from "@/lib/env";
import { isServerConfigured } from "@/lib/env.server";
import { isAuthorizedCron, isCronJob, runCronJob } from "@/lib/integrations/cron";

function reply(body: unknown, status: number) {
  const response = NextResponse.json(body, { status });
  response.headers.set("Cache-Control", "no-store");
  return response;
}

/**
 * Zeitpläne nur mit `Authorization: Bearer <CRON_SECRET>` (GET für Plattform-Cron, POST für eigene Aufrufe).
 * Antwortet ohne gültiges Geheimnis immer mit 401 – auch wenn kein Geheimnis konfiguriert ist.
 */
async function handle(request: NextRequest, ctx: RouteContext<"/api/cron/[job]">) {
  const { job } = await ctx.params;
  if (!isAuthorizedCron(request.headers.get("authorization"))) return reply({ error: "unauthorized" }, 401);
  if (!isCronJob(job)) return reply({ error: "unknown_job" }, 404);
  if (!isSupabaseConfigured() || !isServerConfigured()) return reply({ error: "not_configured" }, 503);
  try {
    return reply({ ok: true, job, result: await runCronJob(job) }, 200);
  } catch {
    return reply({ error: "job_failed" }, 500);
  }
}

export const GET = handle;
export const POST = handle;
