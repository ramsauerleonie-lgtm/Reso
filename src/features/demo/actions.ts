"use server";

import { redirect } from "next/navigation";
import { fail, type ActionState } from "@/features/auth/action-state";
import { checkRateLimits, limitError, readLocale, readString } from "@/features/auth/server-utils";
import { getCurrentUser, homePathForRole } from "@/lib/auth/session";
import { toAppRoles } from "@/lib/roles";
import { getClientKey } from "@/lib/security/request";
import { createSupabaseAdminClient } from "@/lib/supabase/admin";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { isDemoAccessEnabled } from "./config";
import { demoRoleSchema } from "./roles";

/**
 * Meldet Besucher:innen mit dem fiktiven Schaukonto einer Rolle an.
 * Kein Passwort: Der Server erzeugt ein einmaliges Anmelde-Token (es wird keine E-Mail
 * versendet) und löst es sofort ein. Welche Konten das sind, bestimmt nur die Datenbank;
 * sie lehnt außerdem jeden Schreibvorgang dieser Konten ab (RS451).
 */
export async function startDemoAction(_prev: ActionState, formData: FormData): Promise<ActionState> {
  const locale = readLocale(formData);
  if (!isDemoAccessEnabled()) return fail("demoUnavailable");
  const role = demoRoleSchema.safeParse(readString(formData, "role"));
  if (!role.success) return fail("invalidInput");

  const limited = limitError(
    await checkRateLimits({ bucket: "demo_ip", subject: await getClientKey(), max: 30, windowSeconds: 900 }),
  );
  if (limited) return fail(limited);

  // Eine echte Sitzung nie stillschweigend ersetzen.
  const current = await getCurrentUser();
  if (current && !current.isShowcase) return fail("demoSignedIn");

  const admin = createSupabaseAdminClient();
  const { data: email, error } = await admin.rpc("demo_showcase_login", { p_role: role.data });
  if (error || !email) return fail("demoUnavailable");

  const supabase = await createSupabaseServerClient();
  let signedIn = false;
  // Zweiter Versuch, falls gleichzeitig jemand dasselbe Schaukonto geöffnet hat (Token ersetzt).
  for (let attempt = 0; attempt < 2 && !signedIn; attempt++) {
    const link = await admin.auth.admin.generateLink({ type: "magiclink", email });
    const tokenHash = link.data?.properties?.hashed_token;
    if (link.error || !tokenHash) break;
    signedIn = !(await supabase.auth.verifyOtp({ type: "magiclink", token_hash: tokenHash })).error;
  }
  if (!signedIn) return fail("demoUnavailable");
  redirect(`/${locale}${homePathForRole(toAppRoles([role.data])[0]!)}`);
}
