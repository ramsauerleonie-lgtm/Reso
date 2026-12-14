import "server-only";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import type { FeedbackKind, FeedbackStatus, FeedbackTarget } from "./schemas";

export type FeedbackItem = {
  id: string;
  targetType: FeedbackTarget;
  targetId: string | null;
  targetTitle: string | null;
  programTitle: string | null;
  kind: FeedbackKind;
  rating: number | null;
  body: string | null;
  authorRole: string;
  status: FeedbackStatus;
  isDemo: boolean;
  createdOn: string;
};

/** Feedback-Postfach (nur mit `feedback.read`; ohne Namen). */
export async function getFeedbackInbox(
  status: FeedbackStatus | null,
  target: FeedbackTarget | null,
  locale: string,
): Promise<FeedbackItem[]> {
  const supabase = await createSupabaseServerClient();
  const { data } = await supabase.rpc("feedback_inbox", {
    ...(status ? { p_status: status } : {}),
    ...(target ? { p_target_type: target } : {}),
    p_locale: locale,
  });
  return (data ?? []).map((f) => ({
    id: f.id,
    targetType: f.target_type as FeedbackTarget,
    targetId: f.target_id ?? null,
    targetTitle: f.target_title ?? null,
    programTitle: f.program_title ?? null,
    kind: f.kind as FeedbackKind,
    rating: f.rating ?? null,
    body: f.body ?? null,
    authorRole: f.author_role,
    status: f.status as FeedbackStatus,
    isDemo: f.is_demo,
    createdOn: f.created_on,
  }));
}
