"use server";

import { redirect } from "next/navigation";
import { z } from "zod";
import { requireUser, homePathForRole } from "@/lib/auth/session";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { fail, type ActionState } from "@/features/auth/action-state";
import { readLocale, readString } from "@/features/auth/server-utils";
import { GOAL_KEYS, MAX_GOALS, PRIVACY_NOTICE_VERSION, SHARING_MODES } from "./constants";

export async function acceptPrivacyAction(_prev: ActionState, formData: FormData): Promise<ActionState> {
  const locale = readLocale(formData);
  const user = await requireUser(locale, "/onboarding/privacy");
  if (formData.get("understood") !== "on") return { status: "error", fieldErrors: { understood: "acceptRequired" } };

  const supabase = await createSupabaseServerClient();
  const { data: existing } = await supabase
    .from("consents")
    .select("id")
    .eq("user_id", user.id)
    .eq("consent_key", "privacy_notice")
    .eq("version", PRIVACY_NOTICE_VERSION)
    .is("withdrawn_at", null)
    .maybeSingle();
  if (!existing) {
    const { error } = await supabase
      .from("consents")
      .insert({ user_id: user.id, consent_key: "privacy_notice", version: PRIVACY_NOTICE_VERSION });
    if (error) return fail("generic");
  }
  redirect(`/${locale}/onboarding/sharing`);
}

export async function saveSharingAction(_prev: ActionState, formData: FormData): Promise<ActionState> {
  const locale = readLocale(formData);
  const user = await requireUser(locale, "/onboarding/sharing");
  const parsed = z.enum(SHARING_MODES).safeParse(readString(formData, "sharingMode"));
  if (!parsed.success) return { status: "error", fieldErrors: { sharingMode: "required" } };

  const supabase = await createSupabaseServerClient();
  const { error } = await supabase
    .from("user_preferences")
    .update({ sharing_mode: parsed.data, sharing_explained_at: new Date().toISOString() })
    .eq("user_id", user.id);
  if (error) return fail("generic");
  redirect(`/${locale}/onboarding/goals`);
}

export async function saveGoalsAction(_prev: ActionState, formData: FormData): Promise<ActionState> {
  const locale = readLocale(formData);
  const user = await requireUser(locale, "/onboarding/goals");
  const parsed = z
    .array(z.enum(GOAL_KEYS))
    .max(MAX_GOALS, "goalsMax")
    .safeParse([...new Set(formData.getAll("goals").map(String))]);
  if (!parsed.success) return { status: "error", fieldErrors: { goals: parsed.error.issues[0]!.message } };

  const supabase = await createSupabaseServerClient();
  const del = await supabase.from("user_goals").delete().eq("user_id", user.id);
  if (del.error) return fail("generic");
  if (parsed.data.length > 0) {
    const ins = await supabase
      .from("user_goals")
      .insert(parsed.data.map((goal_key) => ({ user_id: user.id, goal_key })));
    if (ins.error) return fail("generic");
  }
  redirect(`/${locale}/onboarding/ready`);
}

export async function completeOnboardingAction(formData: FormData): Promise<void> {
  const locale = readLocale(formData);
  const user = await requireUser(locale, "/onboarding/ready");
  const supabase = await createSupabaseServerClient();
  if (!user.onboardingCompleted) {
    await supabase.from("profiles").update({ onboarding_completed_at: new Date().toISOString() }).eq("id", user.id);
  }
  redirect(`/${locale}${user.roles[0] ? homePathForRole(user.roles[0]) : "/activate"}`);
}
