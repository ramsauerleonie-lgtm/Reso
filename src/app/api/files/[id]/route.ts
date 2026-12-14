import { NextResponse, type NextRequest } from "next/server";
import { isSupabaseConfigured } from "@/lib/env";
import { getCurrentUser } from "@/lib/auth/session";
import { createSupabaseAdminClient } from "@/lib/supabase/admin";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { uuidSchema } from "@/lib/validation/school";

/** Gültigkeit signierter URLs: Bilder kurz, Medien in der Redaktionsvorschau etwas länger. */
const TTL = { image: 600, cover: 3600, asset: 3600, support: 300 } as const;
type FileType = keyof typeof TTL;

function noStore(response: NextResponse) {
  response.headers.set("Cache-Control", "private, no-store");
  return response;
}

/**
 * Weitere geschützte Dateien (Phase 9). Erst prüft die Datenbank das Recht, dann erzeugt der
 * Server eine kurz gültige signierte URL; Speicherpfade gehen nie an den Client.
 *   type=image&content=<id>  Bild in einem Lerninhalt (`content_image`: Inhalt sichtbar + Bild im Text)
 *   type=cover               Programmcover (id = Programm)
 *   type=asset               Medium für die Redaktion (`cms_media_path`)
 *   type=support             Anhang eines Support-Tickets (anfragende Person oder Support)
 */
export async function GET(request: NextRequest, ctx: RouteContext<"/api/files/[id]">) {
  const { id: rawId } = await ctx.params;
  const params = request.nextUrl.searchParams;
  const type = params.get("type") as FileType | null;
  const id = uuidSchema.safeParse(rawId);
  if (!id.success || !type || !(type in TTL)) return noStore(new NextResponse(null, { status: 404 }));
  if (!isSupabaseConfigured()) return noStore(new NextResponse(null, { status: 503 }));
  const user = await getCurrentUser();
  if (!user) return noStore(new NextResponse(null, { status: 401 }));

  const supabase = await createSupabaseServerClient();
  let file: { storage_path: string; mime_type: string; original_name?: string | null } | undefined;
  let bucket = "program-media";
  if (type === "image") {
    const content = uuidSchema.safeParse(params.get("content"));
    if (!content.success) return noStore(new NextResponse(null, { status: 404 }));
    const { data } = await supabase.rpc("content_image", { p_content: content.data, p_asset: id.data });
    file = data?.[0];
  } else if (type === "cover") {
    const { data } = await supabase.rpc("program_cover", { p_program: id.data });
    file = data?.[0];
  } else if (type === "asset") {
    const { data } = await supabase.rpc("cms_media_path", { p_id: id.data });
    file = data?.[0];
  } else {
    const { data } = await supabase.rpc("support_attachment_path", { p_id: id.data });
    file = data?.[0];
    bucket = "support-attachments";
  }
  if (!file) return noStore(new NextResponse(null, { status: 404 }));

  const download = type === "support" ? { download: file.original_name || true } : undefined;
  const { data: signed } = await createSupabaseAdminClient()
    .storage.from(bucket)
    .createSignedUrl(file.storage_path, TTL[type], download);
  if (!signed?.signedUrl) return noStore(new NextResponse(null, { status: 404 }));
  return noStore(NextResponse.redirect(signed.signedUrl, 307));
}
