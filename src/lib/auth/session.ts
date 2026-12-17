import "server-only";
import { cache } from "react";
import { redirect } from "next/navigation";
import { connection } from "next/server";
import { locale as rootLocale } from "next/root-params";
import { isSupabaseConfigured } from "@/lib/env";
import { toAppRoles, type Role } from "@/lib/roles";
import { createSupabaseServerClient } from "@/lib/supabase/server";

export type AppUser = {
  id: string;
  accountKind: "adult" | "student";
  displayName: string | null;
  username: string | null;
  locale: "de" | "en";
  isDemo: boolean;
  /** Gemeinsam genutztes Schaukonto des Demo-Zugangs: die Datenbank lehnt jedes Schreiben ab. */
  isShowcase: boolean;
  onboardingCompleted: boolean;
  /** Raw role keys from the database (e.g. "teacher", "super_admin"). */
  roleKeys: string[];
  /** App roles in priority order; empty for accounts without an activated role. */
  roles: Role[];
};

/**
 * Data Access Layer: einzige Stelle, die die Sitzung liest.
 * getClaims() prüft das JWT (Signatur/Ablauf); Profil und Rollen kommen
 * aus der Datenbank unter RLS. Pro Anfrage einmal ausgeführt (React cache).
 */
export const getCurrentUser = cache(async (): Promise<AppUser | null> => {
  // Immer erst zur Anfragezeit: ohne Supabase keine statische Weiterleitung in der Shell,
  // mit Supabase liest die Sitzungsprüfung Uhrzeit/Cookies (darf nicht vorab gerendert werden).
  await connection();
  if (!isSupabaseConfigured()) return null;
  const supabase = await createSupabaseServerClient();
  const { data, error } = await supabase.auth.getClaims();
  const userId = data?.claims?.sub;
  if (error || !userId) return null;

  const [profileResult, rolesResult] = await Promise.all([
    supabase
      .from("profiles")
      .select("id, account_kind, display_name, username, locale, is_demo, onboarding_completed_at")
      .eq("id", userId)
      .maybeSingle(),
    supabase.rpc("my_roles"),
  ]);
  const profile = profileResult.data;
  if (!profile) return null;
  const showcase = profile.is_demo ? (await supabase.rpc("is_demo_showcase")).data === true : false;
  const roleKeys = (rolesResult.data ?? []).map((row) => row.role_key);

  return {
    id: profile.id,
    accountKind: profile.account_kind === "student" ? "student" : "adult",
    displayName: profile.display_name,
    username: profile.username,
    locale: profile.locale === "en" ? "en" : "de",
    isDemo: profile.is_demo,
    isShowcase: showcase,
    onboardingCompleted: profile.onboarding_completed_at !== null,
    roleKeys,
    roles: toAppRoles(roleKeys),
  };
});

/** Angemeldet? Sonst zur Anmeldung (mit Rücksprungziel). */
export async function requireUser(locale: string, next?: string): Promise<AppUser> {
  const user = await getCurrentUser();
  if (!user) {
    const query = next ? `?next=${encodeURIComponent(next)}` : "";
    redirect(`/${locale}/login${query}`);
  }
  return user;
}

/** Startbereich einer angemeldeten Person (berücksichtigt Aktivierung und Onboarding). */
export function landingPath(user: AppUser): string {
  if (user.roles.length === 0) return "/activate";
  if (!user.onboardingCompleted) return "/onboarding/privacy";
  return homePathForRole(user.roles[0]!);
}

export function homePathForRole(role: Role): string {
  switch (role) {
    case "teacher":
      return "/teach";
    case "parent":
      return "/family";
    case "admin":
      return "/admin";
    default:
      return "/today";
  }
}

/**
 * Bereichsschutz: Person muss angemeldet sein, eine der Rollen haben und das
 * Onboarding abgeschlossen haben. Die Datenbank (RLS) schützt zusätzlich.
 */
export async function requireRole(locale: string, allowed: readonly Role[], next?: string): Promise<AppUser> {
  const user = await requireUser(locale, next);
  if (user.roles.length === 0) redirect(`/${locale}/activate`);
  if (!user.onboardingCompleted) redirect(`/${locale}/onboarding/privacy`);
  if (!user.roles.some((role) => allowed.includes(role))) redirect(`/${locale}${landingPath(user)}`);
  return user;
}

/** Aktive Rolle für Navigation: bevorzugt die Rolle des aufgerufenen Bereichs. */
export function activeRoleFor(user: AppUser, preferred: readonly Role[]): Role {
  return user.roles.find((role) => preferred.includes(role)) ?? user.roles[0] ?? "private";
}

/** Angemeldete Person für Seiten im App-Bereich (Locale aus der URL). */
export async function appUser(): Promise<AppUser> {
  return requireUser(await rootLocale());
}
