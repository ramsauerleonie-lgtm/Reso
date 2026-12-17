"use server";

import { refresh } from "next/cache";
import { z } from "zod";
import { getCurrentUser } from "@/lib/auth/session";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { FEEDBACK_STATUSES, feedbackSchema, type FeedbackInput } from "./schemas";

export type FeedbackError = "notAllowed" | "invalidInput" | "limitReached" | "notFound" | "demoReadOnly" | "generic";
export type FeedbackResult = { ok: true } | { ok: false; error: FeedbackError };

function dbError(code?: string): FeedbackError {
  if (code === "42501") return "notAllowed";
  if (code === "22023") return "invalidInput";
  if (code === "RS429") return "limitReached";
  if (code === "P0002") return "notFound";
  if (code === "RS451") return "demoReadOnly";
  return "generic";
}

/** Feedback senden – ohne Namen; Sichtbarkeit des Ziels und Rate-Limit prüft die Datenbank. */
export async function submitFeedbackAction(input: FeedbackInput): Promise<FeedbackResult> {
  const v = feedbackSchema.safeParse(input);
  if (!v.success) return { ok: false, error: "invalidInput" };
  if (!(await getCurrentUser())) return { ok: false, error: "notAllowed" };
  const supabase = await createSupabaseServerClient();
  const { error } = await supabase.rpc("submit_feedback", {
    p_target_type: v.data.targetType,
    p_target_id: v.data.targetId as string,
    p_kind: v.data.kind,
    p_rating: v.data.rating as number,
    p_body: v.data.body,
  });
  return error ? { ok: false, error: dbError(error.code) } : { ok: true };
}

export async function setFeedbackStatusAction(id: string, status: string): Promise<FeedbackResult> {
  const v = z.object({ id: z.uuid(), status: z.enum(FEEDBACK_STATUSES) }).safeParse({ id, status });
  if (!v.success) return { ok: false, error: "invalidInput" };
  if (!(await getCurrentUser())) return { ok: false, error: "notAllowed" };
  const supabase = await createSupabaseServerClient();
  const { error } = await supabase.rpc("set_feedback_status", { p_id: v.data.id, p_status: v.data.status });
  if (error) return { ok: false, error: dbError(error.code) };
  refresh();
  return { ok: true };
}
