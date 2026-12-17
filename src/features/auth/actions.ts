"use server";

import { redirect } from "next/navigation";
import { getSiteUrl } from "@/lib/env";
import { getCurrentUser, landingPath } from "@/lib/auth/session";
import { isStudentEmail } from "@/lib/auth/student-credentials";
import { getClientKey } from "@/lib/security/request";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import {
  forgotPasswordSchema,
  invitationCodeSchema,
  loginSchema,
  registerSchema,
  resetPasswordSchema,
  safeNextPath,
  toFieldErrors,
} from "@/lib/validation/auth";
import { fail, type ActionState } from "./action-state";
import { checkRateLimits, isFullyConfigured, limitError, readLocale, readString } from "./server-utils";

export async function signInAction(_prev: ActionState, formData: FormData): Promise<ActionState> {
  const locale = readLocale(formData);
  const values = { email: readString(formData, "email") };
  if (!isFullyConfigured()) return fail("notConfigured", values);

  const parsed = loginSchema.safeParse({ email: values.email, password: readString(formData, "password") });
  if (!parsed.success) return { status: "error", fieldErrors: toFieldErrors(parsed.error), values };
  if (isStudentEmail(parsed.data.email)) return fail("invalidCredentials", values);

  const limited = limitError(
    await checkRateLimits(
      { bucket: "login_ip", subject: await getClientKey(), max: 30, windowSeconds: 900 },
      { bucket: "login_email", subject: parsed.data.email, max: 10, windowSeconds: 900 },
    ),
  );
  if (limited) return fail(limited, values);

  const supabase = await createSupabaseServerClient();
  const { error } = await supabase.auth.signInWithPassword(parsed.data);
  if (error) {
    return fail(error.code === "email_not_confirmed" ? "emailNotConfirmed" : "invalidCredentials", values);
  }

  const user = await getCurrentUser();
  const next = safeNextPath(readString(formData, "next"), "");
  redirect(`/${locale}${next && user?.onboardingCompleted ? next : user ? landingPath(user) : "/"}`);
}

export async function signUpAction(_prev: ActionState, formData: FormData): Promise<ActionState> {
  const locale = readLocale(formData);
  const values = {
    displayName: readString(formData, "displayName"),
    email: readString(formData, "email"),
    signupRole: readString(formData, "signupRole"),
  };
  if (!isFullyConfigured()) return fail("notConfigured", values);

  const parsed = registerSchema.safeParse({
    ...values,
    password: readString(formData, "password"),
    passwordConfirm: readString(formData, "passwordConfirm"),
    acceptTerms: formData.get("acceptTerms") ?? undefined,
  });
  if (!parsed.success) return { status: "error", fieldErrors: toFieldErrors(parsed.error), values };

  const limited = limitError(
    await checkRateLimits({ bucket: "signup_ip", subject: await getClientKey(), max: 5, windowSeconds: 3600 }),
  );
  if (limited) return fail(limited, values);

  const supabase = await createSupabaseServerClient();
  const { error } = await supabase.auth.signUp({
    email: parsed.data.email,
    password: parsed.data.password,
    options: {
      emailRedirectTo: `${getSiteUrl()}/${locale}/auth/callback?next=/onboarding/privacy`,
      data: {
        display_name: parsed.data.displayName,
        locale,
        // Wird nur für "parent"/"private_participant" übernommen (DB-Trigger).
        // Lehrkräfte aktivieren ihre Rolle mit einem Einladungscode.
        signup_role: parsed.data.signupRole,
      },
    },
  });
  if (error) {
    if (error.code === "weak_password") {
      return { status: "error", fieldErrors: { password: "passwordWeak" }, values };
    }
    if (error.code === "over_email_send_rate_limit" || error.status === 429) return fail("rateLimited", values);
    // Vorhandene Konten werden bewusst nicht verraten (Supabase antwortet neutral).
    console.error("sign up failed", error.code);
    return fail("generic", values);
  }
  redirect(`/${locale}/register/check-email`);
}

export async function forgotPasswordAction(_prev: ActionState, formData: FormData): Promise<ActionState> {
  const locale = readLocale(formData);
  const values = { email: readString(formData, "email") };
  if (!isFullyConfigured()) return fail("notConfigured", values);
  const parsed = forgotPasswordSchema.safeParse(values);
  if (!parsed.success) return { status: "error", fieldErrors: toFieldErrors(parsed.error), values };

  const limits = await checkRateLimits(
    { bucket: "reset_ip", subject: await getClientKey(), max: 10, windowSeconds: 3600 },
    { bucket: "reset_email", subject: parsed.data.email, max: 3, windowSeconds: 3600 },
  );
  if (limits === "unavailable") return fail("generic", values);
  if (limits === "ok" && !isStudentEmail(parsed.data.email)) {
    const supabase = await createSupabaseServerClient();
    const { error } = await supabase.auth.resetPasswordForEmail(parsed.data.email, {
      redirectTo: `${getSiteUrl()}/${locale}/auth/callback?next=/reset-password`,
    });
    if (error) console.error("password reset request failed", error.code);
  }
  // Immer dieselbe Antwort, damit nicht erkennbar ist, ob ein Konto existiert.
  return { status: "success", message: "resetEmailSent" };
}

export async function resetPasswordAction(_prev: ActionState, formData: FormData): Promise<ActionState> {
  const locale = readLocale(formData);
  if (!isFullyConfigured()) return fail("notConfigured");
  const parsed = resetPasswordSchema.safeParse({
    password: readString(formData, "password"),
    passwordConfirm: readString(formData, "passwordConfirm"),
  });
  if (!parsed.success) return { status: "error", fieldErrors: toFieldErrors(parsed.error) };

  const user = await getCurrentUser();
  if (!user || user.accountKind === "student" || user.isShowcase) return fail("sessionExpired");
  const supabase = await createSupabaseServerClient();
  const { error } = await supabase.auth.updateUser({ password: parsed.data.password });
  if (error) {
    if (error.code === "weak_password" || error.code === "same_password") {
      return { status: "error", fieldErrors: { password: "passwordWeak" } };
    }
    return fail("generic");
  }
  redirect(`/${locale}${landingPath(user)}`);
}

export async function activateRoleAction(_prev: ActionState, formData: FormData): Promise<ActionState> {
  const locale = readLocale(formData);
  const values = { code: readString(formData, "code") };
  if (!isFullyConfigured()) return fail("notConfigured", values);
  const user = await getCurrentUser();
  if (!user) redirect(`/${locale}/login?next=/activate`);
  if (user.accountKind === "student") return fail("notAllowed", values);

  const parsed = invitationCodeSchema.safeParse(values.code);
  if (!parsed.success) return { status: "error", fieldErrors: { code: parsed.error.issues[0]!.message }, values };

  const supabase = await createSupabaseServerClient();
  const { data, error } = await supabase.rpc("redeem_invitation", { p_code: parsed.data });
  if (error) return fail("generic", values);
  const result = data as { ok: boolean; reason?: string };
  if (!result.ok) return fail(codeReason(result.reason), values);
  redirect(`/${locale}${user.onboardingCompleted ? "/teach" : "/onboarding/privacy"}`);
}

export async function signOutAction(): Promise<void> {
  if (!isFullyConfigured()) return;
  const supabase = await createSupabaseServerClient();
  await supabase.auth.signOut({ scope: "local" });
}

function codeReason(reason: string | undefined): string {
  switch (reason) {
    case "rate_limited":
      return "rateLimited";
    case "not_allowed":
      return "notAllowed";
    case "already_linked":
      return "alreadyLinked";
    default:
      return "codeInvalid";
  }
}
