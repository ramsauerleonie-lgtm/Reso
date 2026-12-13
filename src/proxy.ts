import createMiddleware from "next-intl/middleware";
import { NextResponse, type NextRequest } from "next/server";
import { routing } from "./i18n/routing";
import { refreshSupabaseSession } from "./lib/supabase/proxy";

const handleI18nRouting = createMiddleware(routing);

/** Bereiche, die eine Anmeldung voraussetzen (Pfad ohne Locale). */
const PROTECTED =
  /^\/(today|checkin|growth|programs|library|progress|saved|profile|notifications|settings|help|teach|family|admin|licenses|community|messages|moderation|projects)(\/|$)/;

/**
 * 1. Locale-Routing (next-intl)
 * 2. Auffrischen der Supabase-Sitzung
 * 3. Optimistische Weiterleitung geschützter Bereiche ohne Sitzung zur Anmeldung.
 *    Die verbindliche Prüfung erfolgt serverseitig (src/lib/auth/session.ts) und per RLS.
 */
export default async function proxy(request: NextRequest) {
  const response = handleI18nRouting(request);
  // Weiterleitungen (z. B. "/" → "/de") brauchen keine Sitzungsauffrischung.
  if (response.headers.has("location")) return response;

  const { response: refreshed, userId } = await refreshSupabaseSession(request, response);

  const [, locale, ...rest] = request.nextUrl.pathname.split("/");
  const path = `/${rest.join("/")}`;
  if (!userId && PROTECTED.test(path) && routing.locales.includes(locale as (typeof routing.locales)[number])) {
    const target = new URL(`/${locale}/login`, request.url);
    target.searchParams.set("next", path);
    const redirect = NextResponse.redirect(target);
    // Von der Auffrischung gesetzte/gelöschte Cookies übernehmen.
    for (const cookie of refreshed.cookies.getAll()) redirect.cookies.set(cookie);
    return redirect;
  }
  return refreshed;
}

export const config = {
  // Skip API routes, Next internals, and files with an extension (assets).
  matcher: ["/((?!api|_next|_vercel|.*\\..*).*)"],
};
