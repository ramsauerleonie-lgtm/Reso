"use server";

import { randomBytes } from "node:crypto";
import { redirect } from "next/navigation";
import { getServerEnv } from "@/lib/env.server";
import { deriveStudentPassword, studentEmail } from "@/lib/auth/student-credentials";
import { getClientKey } from "@/lib/security/request";
import { createSupabaseAdminClient } from "@/lib/supabase/admin";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import {
  classCodeSchema,
  studentLoginSchema,
  studentProfileSchema,
  studentResetPinSchema,
  toFieldErrors,
} from "@/lib/validation/auth";
import { fail, type ActionState } from "./action-state";
import { clearJoinToken, readJoinToken, setJoinToken } from "./join-token";
import { checkRateLimits, isFullyConfigured, limitError, readLocale, readString } from "./server-utils";

/** Schritt 1: Klassencode prüfen (rate-limitiert, nur serverseitig). */
export async function checkClassCodeAction(_prev: ActionState, formData: FormData): Promise<ActionState> {
  const locale = readLocale(formData);
  const values = { code: readString(formData, "code") };
  if (!isFullyConfigured()) return fail("notConfigured", values);

  const parsed = classCodeSchema.safeParse(values.code);
  if (!parsed.success) return { status: "error", fieldErrors: { code: parsed.error.issues[0]!.message }, values };

  const admin = createSupabaseAdminClient();
  const { data, error } = await admin.rpc("check_class_code", {
    p_code: parsed.data,
    p_client_key: await getClientKey(),
  });
  if (error) return fail("generic", values);
  const result = data as {
    ok: boolean;
    reason?: string;
    code_id?: string;
    class_id?: string;
    class_name?: string;
    school_name?: string;
    is_demo?: boolean;
  };
  if (!result.ok) return fail(result.reason === "rate_limited" ? "rateLimited" : "codeInvalid", values);

  await setJoinToken({
    codeId: result.code_id!,
    classId: result.class_id!,
    className: result.class_name!,
    schoolName: result.school_name!,
    isDemo: result.is_demo === true,
  });
  redirect(`/${locale}/join/confirm`);
}

/** „Das ist nicht meine Klasse“ – Zwischenstand verwerfen. */
export async function cancelJoinAction(formData: FormData): Promise<void> {
  const locale = readLocale(formData);
  if (isFullyConfigured()) await clearJoinToken();
  redirect(`/${locale}/join`);
}

/** Schritt 3: Schülerkonto anlegen, Beitritt anfragen, anmelden. */
export async function createStudentAccountAction(_prev: ActionState, formData: FormData): Promise<ActionState> {
  const locale = readLocale(formData);
  const values = { alias: readString(formData, "alias"), username: readString(formData, "username") };
  if (!isFullyConfigured()) return fail("notConfigured", values);

  const join = await readJoinToken();
  if (!join) return fail("joinExpired", values);

  const parsed = studentProfileSchema.safeParse({
    ...values,
    pin: readString(formData, "pin"),
    pinConfirm: readString(formData, "pinConfirm"),
  });
  if (!parsed.success) return { status: "error", fieldErrors: toFieldErrors(parsed.error), values };

  const limited = limitError(
    await checkRateLimits({ bucket: "student_signup_ip", subject: await getClientKey(), max: 15, windowSeconds: 3600 }),
  );
  if (limited) return fail(limited, values);

  const admin = createSupabaseAdminClient();
  const { data: taken } = await admin.from("profiles").select("id").eq("username", parsed.data.username).maybeSingle();
  if (taken) return { status: "error", fieldErrors: { username: "usernameTaken" }, values };

  const email = studentEmail(parsed.data.username);
  const created = await admin.auth.admin.createUser({
    email,
    // Vorläufiges Zufallspasswort; das endgültige hängt von der Konto-ID ab.
    password: randomBytes(32).toString("base64url"),
    email_confirm: true,
    app_metadata: { account_kind: "student", username: parsed.data.username, is_demo: join.isDemo },
    user_metadata: { display_name: parsed.data.alias, locale },
  });
  if (created.error || !created.data.user) {
    if (created.error?.code === "email_exists" || created.error?.status === 422) {
      return { status: "error", fieldErrors: { username: "usernameTaken" }, values };
    }
    console.error("student account creation failed", created.error?.code);
    return fail("generic", values);
  }
  const userId = created.data.user.id;
  const password = deriveStudentPassword(getServerEnv().STUDENT_PASSWORD_PEPPER, userId, parsed.data.pin);

  const updated = await admin.auth.admin.updateUserById(userId, { password });
  const joined = updated.error
    ? null
    : await admin.rpc("register_student_join", { p_code_id: join.codeId, p_student: userId });
  const joinResult = joined?.data as { ok: boolean; reason?: string } | undefined;
  if (!joinResult?.ok) {
    // Aufräumen, damit kein verwaistes Konto zurückbleibt.
    await admin.auth.admin.deleteUser(userId);
    return fail(joinResult?.reason === "invalid" ? "joinExpired" : "generic", values);
  }

  await clearJoinToken();
  const supabase = await createSupabaseServerClient();
  const signIn = await supabase.auth.signInWithPassword({ email, password });
  if (signIn.error) redirect(`/${locale}/login/student`);
  redirect(`/${locale}/onboarding/privacy`);
}

/** Anmeldung mit Benutzername + PIN (Sperre nach Fehlversuchen). */
export async function studentSignInAction(_prev: ActionState, formData: FormData): Promise<ActionState> {
  const locale = readLocale(formData);
  const values = { username: readString(formData, "username") };
  if (!isFullyConfigured()) return fail("notConfigured", values);

  const parsed = studentLoginSchema.safeParse({ ...values, pin: readString(formData, "pin") });
  if (!parsed.success) return { status: "error", fieldErrors: toFieldErrors(parsed.error), values };

  const limited = limitError(
    await checkRateLimits(
      { bucket: "student_login_ip", subject: await getClientKey(), max: 30, windowSeconds: 900 },
      { bucket: "student_login_user", subject: parsed.data.username, max: 5, windowSeconds: 900 },
    ),
    "studentLocked",
  );
  if (limited) return fail(limited, values);

  const admin = createSupabaseAdminClient();
  const { data: profile } = await admin
    .from("profiles")
    .select("id, access_disabled_at")
    .eq("username", parsed.data.username)
    .eq("account_kind", "student")
    .maybeSingle();
  // Gesperrte Zugänge: gleiche Meldung wie bei falscher PIN (keine Kontoauskunft).
  if (!profile || profile.access_disabled_at) return fail("studentInvalid", values);

  const supabase = await createSupabaseServerClient();
  const { error } = await supabase.auth.signInWithPassword({
    email: studentEmail(parsed.data.username),
    password: deriveStudentPassword(getServerEnv().STUDENT_PASSWORD_PEPPER, profile.id, parsed.data.pin),
  });
  if (error) return fail("studentInvalid", values);
  redirect(`/${locale}/today`);
}

/** PIN vergessen: Einmalcode der Lehrkraft + neue PIN. */
export async function studentResetPinAction(_prev: ActionState, formData: FormData): Promise<ActionState> {
  const locale = readLocale(formData);
  const values = { code: readString(formData, "code") };
  if (!isFullyConfigured()) return fail("notConfigured", values);

  const parsed = studentResetPinSchema.safeParse({
    ...values,
    pin: readString(formData, "pin"),
    pinConfirm: readString(formData, "pinConfirm"),
  });
  if (!parsed.success) return { status: "error", fieldErrors: toFieldErrors(parsed.error), values };

  const admin = createSupabaseAdminClient();
  const { data, error } = await admin.rpc("consume_student_access_code", {
    p_code: parsed.data.code,
    p_client_key: await getClientKey(),
  });
  if (error) return fail("generic", values);
  const result = data as { ok: boolean; reason?: string; student_id?: string; username?: string };
  if (!result.ok || !result.student_id || !result.username) {
    return fail(result.reason === "rate_limited" ? "rateLimited" : "codeInvalid", values);
  }

  const password = deriveStudentPassword(getServerEnv().STUDENT_PASSWORD_PEPPER, result.student_id, parsed.data.pin);
  const updated = await admin.auth.admin.updateUserById(result.student_id, { password });
  if (updated.error) return fail("generic", values);

  const supabase = await createSupabaseServerClient();
  const signIn = await supabase.auth.signInWithPassword({ email: studentEmail(result.username), password });
  if (signIn.error) redirect(`/${locale}/login/student`);
  redirect(`/${locale}/today`);
}
