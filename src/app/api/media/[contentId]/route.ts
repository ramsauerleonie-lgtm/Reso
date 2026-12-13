import { NextResponse, type NextRequest } from "next/server";
import { isSupabaseConfigured } from "@/lib/env";
import { getCurrentUser } from "@/lib/auth/session";
import { createSupabaseAdminClient } from "@/lib/supabase/admin";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { uuidSchema } from "@/lib/validation/school";

const MEDIA_BUCKET = "program-media";

/** Gültigkeit signierter URLs: lang genug für eine Wiedergabe, kurz genug gegen Weitergabe. */
const TTL_SECONDS = { stream: 3 * 3600, document: 10 * 60, captions: 3600 } as const;

function noStore(response: NextResponse) {
  response.headers.set("Cache-Control", "private, no-store");
  return response;
}

/**
 * Lizenzabhängiger Medienzugriff:
 * 1. Rechteprüfung in der Datenbank (`content_media`, RLS-Logik: Lizenz, Freischaltung, Rolle).
 * 2. Erst danach erzeugt der Server mit der Service-Rolle eine kurz gültige signierte URL
 *    für den privaten Bucket und leitet dorthin weiter. Pfade werden nie an den Client gegeben.
 */
export async function GET(request: NextRequest, ctx: RouteContext<"/api/media/[contentId]">) {
  const { contentId } = await ctx.params;
  const id = uuidSchema.safeParse(contentId);
  const variant = request.nextUrl.searchParams.get("variant") === "captions" ? "captions" : "media";
  const download = request.nextUrl.searchParams.get("download") === "1";
  if (!id.success) return noStore(new NextResponse(null, { status: 404 }));
  if (!isSupabaseConfigured()) return noStore(new NextResponse(null, { status: 503 }));

  const user = await getCurrentUser();
  if (!user) return noStore(new NextResponse(null, { status: 401 }));

  const supabase = await createSupabaseServerClient();
  const { data, error } = await supabase.rpc("content_media", { p_content: id.data, p_variant: variant });
  const media = data?.[0];
  if (error || !media) return noStore(new NextResponse(null, { status: 404 }));

  const ttl =
    variant === "captions"
      ? TTL_SECONDS.captions
      : /^(video|audio)\//.test(media.mime_type)
        ? TTL_SECONDS.stream
        : TTL_SECONDS.document;
  const { data: signed, error: signError } = await createSupabaseAdminClient()
    .storage.from(MEDIA_BUCKET)
    .createSignedUrl(media.storage_path, ttl, download ? { download: true } : undefined);
  if (signError || !signed?.signedUrl) return noStore(new NextResponse(null, { status: 404 }));

  return noStore(NextResponse.redirect(signed.signedUrl, 307));
}
