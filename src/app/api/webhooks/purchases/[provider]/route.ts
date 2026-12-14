import { NextResponse, type NextRequest } from "next/server";
import { isSupabaseConfigured } from "@/lib/env";
import { isServerConfigured } from "@/lib/env.server";
import { getPurchaseAdapter, ingestPurchase } from "@/lib/integrations/purchases";

function reply(body: unknown, status: number) {
  const response = NextResponse.json(body, { status });
  response.headers.set("Cache-Control", "no-store");
  return response;
}

/**
 * Eingang für Kauf-Webhooks. Ohne geprüften Adapter (derzeit für alle Anbieter) wird jede
 * Anfrage mit 501 abgelehnt – es wird nichts gespeichert und nichts freigeschaltet.
 */
export async function POST(request: NextRequest, ctx: RouteContext<"/api/webhooks/purchases/[provider]">) {
  const { provider } = await ctx.params;
  const adapter = getPurchaseAdapter(provider);
  if (!adapter) return reply({ error: "not_configured" }, 501);
  if (!isSupabaseConfigured() || !isServerConfigured()) return reply({ error: "not_configured" }, 503);
  const events = await adapter.verifyAndParse(request);
  if (!events) return reply({ error: "unauthorized" }, 401);
  try {
    const results = [];
    for (const event of events) results.push(await ingestPurchase(adapter.provider, event));
    return reply({ ok: true, received: results.length }, 200);
  } catch {
    return reply({ error: "ingest_failed" }, 500);
  }
}
