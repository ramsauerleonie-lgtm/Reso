import { NextResponse, type NextRequest } from "next/server";
import { isSupabaseConfigured } from "@/lib/env";
import { getCurrentUser } from "@/lib/auth/session";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { uuidSchema } from "@/lib/validation/school";
import { buildIcs, type IcsEvent } from "@/features/events/ics";

function noStore(response: NextResponse) {
  response.headers.set("Cache-Control", "private, no-store");
  return response;
}

/**
 * Kalenderdatei (.ics) zum Herunterladen – nur mit Sitzung, Rechte prüft die Datenbank:
 *   /api/calendar/<id>   ein sichtbarer Termin (Meeting-Link nur, wenn für die Person freigegeben)
 *   /api/calendar/mine   alle eigenen Anmeldungen ab gestern
 * Kein Abo-Link (der bräuchte einen dauerhaften Zugangsschlüssel in der URL).
 */
export async function GET(request: NextRequest, ctx: RouteContext<"/api/calendar/[id]">) {
  const { id: rawId } = await ctx.params;
  const mine = rawId === "mine";
  const id = uuidSchema.safeParse(rawId);
  if (!mine && !id.success) return noStore(new NextResponse(null, { status: 404 }));
  if (!isSupabaseConfigured()) return noStore(new NextResponse(null, { status: 503 }));
  const user = await getCurrentUser();
  if (!user) return noStore(new NextResponse(null, { status: 401 }));

  const supabase = await createSupabaseServerClient();
  let events: IcsEvent[] = [];
  if (mine) {
    const { data } = await supabase.rpc("my_registered_events", {});
    events = (data ?? []).map((e) => ({
      id: e.id,
      title: e.title,
      description: e.description ?? null,
      location: e.location ?? null,
      meetingUrl: e.meeting_url ?? null,
      startsAt: e.starts_at,
      endsAt: e.ends_at,
      status: e.status,
      updatedAt: e.updated_at,
    }));
  } else {
    const { data, error } = await supabase.rpc("event_detail", { p_id: id.data! });
    if (error || !data) return noStore(new NextResponse(null, { status: 404 }));
    const e = data as Record<string, string | null>;
    if (e.status === "draft") return noStore(new NextResponse(null, { status: 404 }));
    events = [
      {
        id: e.id!,
        title: e.title!,
        description: e.description,
        location: e.location,
        meetingUrl: e.meeting_url,
        startsAt: e.starts_at!,
        endsAt: e.ends_at!,
        status: e.status!,
      },
    ];
  }
  const body = buildIcs(events, { name: "RESO", host: request.nextUrl.host || "reso.app" });
  const response = new NextResponse(body, {
    headers: {
      "Content-Type": "text/calendar; charset=utf-8",
      "Content-Disposition": `attachment; filename="${mine ? "reso-termine" : "reso-termin"}.ics"`,
      "X-Content-Type-Options": "nosniff",
    },
  });
  return noStore(response);
}
