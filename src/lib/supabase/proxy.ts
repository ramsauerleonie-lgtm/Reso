import { createServerClient } from "@supabase/ssr";
import type { NextRequest, NextResponse } from "next/server";
import { getPublicSupabaseEnv } from "@/lib/env";
import type { Database } from "./database.types";

/**
 * Frischt die Supabase-Sitzung auf (Token-Rotation) und schreibt die
 * Cookies sowohl in die Anfrage (für nachgelagerte Server Components)
 * als auch in die Antwort. Keine Autorisierung hier – die erfolgt
 * serverseitig nahe an den Daten (src/lib/auth/session.ts) und per RLS.
 */
export async function refreshSupabaseSession(
  request: NextRequest,
  response: NextResponse,
): Promise<{ response: NextResponse; userId: string | null }> {
  const env = getPublicSupabaseEnv();
  if (!env) return { response, userId: null };

  const supabase = createServerClient<Database>(env.url, env.anonKey, {
    cookies: {
      getAll() {
        return request.cookies.getAll();
      },
      setAll(cookiesToSet, headers) {
        for (const { name, value } of cookiesToSet) request.cookies.set(name, value);
        for (const { name, value, options } of cookiesToSet) response.cookies.set(name, value, options);
        for (const [key, value] of Object.entries(headers ?? {})) response.headers.set(key, value);
      },
    },
  });

  // Wichtig: zwischen Client-Erstellung und getClaims() nichts anderes ausführen.
  const { data } = await supabase.auth.getClaims();
  return { response, userId: data?.claims?.sub ?? null };
}
