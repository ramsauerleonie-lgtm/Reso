import { NextResponse, type NextRequest } from "next/server";
import type { EmailOtpType } from "@supabase/supabase-js";
import { routing, type AppLocale } from "@/i18n/routing";
import { getSiteUrl, isSupabaseConfigured } from "@/lib/env";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { safeNextPath } from "@/lib/validation/auth";

const OTP_TYPES: EmailOtpType[] = ["signup", "recovery", "email_change", "email", "invite", "magiclink"];

/**
 * Ziel der E-Mail-Links (Bestätigung, Passwort zurücksetzen).
 * Unterstützt PKCE (?code=) und Token-Hash (?token_hash=&type=).
 * Weiterleitungen nur auf app-interne Pfade.
 */
export async function GET(request: NextRequest, { params }: RouteContext<"/[locale]/auth/callback">) {
  const { locale: raw } = await params;
  const locale: AppLocale = routing.locales.includes(raw as AppLocale) ? (raw as AppLocale) : routing.defaultLocale;
  const site = getSiteUrl();
  const url = request.nextUrl;
  const next = safeNextPath(url.searchParams.get("next"), "/onboarding/privacy");
  const failure = NextResponse.redirect(`${site}/${locale}/login?error=link`);
  if (!isSupabaseConfigured()) return failure;

  const supabase = await createSupabaseServerClient();
  const code = url.searchParams.get("code");
  const tokenHash = url.searchParams.get("token_hash");
  const type = url.searchParams.get("type") as EmailOtpType | null;

  let ok = false;
  if (code) {
    ok = !(await supabase.auth.exchangeCodeForSession(code)).error;
  } else if (tokenHash && type && OTP_TYPES.includes(type)) {
    ok = !(await supabase.auth.verifyOtp({ type, token_hash: tokenHash })).error;
  }
  if (!ok) return failure;
  return NextResponse.redirect(`${site}/${locale}${next}`);
}
