"use server";

import { refresh } from "next/cache";
import { after } from "next/server";
import { flagCommunityText } from "@/lib/ai/moderation";
import { z } from "zod";
import { getCurrentUser } from "@/lib/auth/session";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { getMessages, type ChatMessage } from "./queries";
import {
  REACTIONS,
  commentSchema,
  groupSchema,
  groupSettingsSchema,
  messageSchema,
  moderateSchema,
  postSchema,
  postUpdateSchema,
  reportSchema,
  resolveSchema,
  restrictSchema,
  revealSchema,
  schoolCommunicationSchema,
  type GroupInput,
  type GroupSettingsInput,
  type PostInput,
  type ReportInput,
} from "./schemas";

/**
 * Community und Nachrichten – Schreibwege. Jede Aktion: Sitzung, Zod-Validierung,
 * dann eine geprüfte Datenbankfunktion (Berechtigung, Regeln, Rate-Limit, Audit).
 */

export type CommunityError =
  | "notAllowed"
  | "invalidInput"
  | "rulesRequired"
  | "restricted"
  | "limitReached"
  | "anonymousNotAllowed"
  | "demoReadOnly"
  | "generic";

export type CommunityResult<T = undefined> = { ok: true; data?: T } | { ok: false; error: CommunityError };

const idSchema = z.uuid();

function dbError(error: { code?: string; message?: string } | null): CommunityError {
  switch (error?.code) {
    case "42501":
      return "notAllowed";
    case "RS428":
      return "rulesRequired";
    case "RS423":
      return "restricted";
    case "RS429":
      return "limitReached";
    case "22023":
    case "23514":
      return error.message?.includes("anonymous") ? "anonymousNotAllowed" : "invalidInput";
    case "RS451":
      return "demoReadOnly";
    default:
      return "generic";
  }
}

async function rpcClient() {
  const user = await getCurrentUser();
  if (!user) return null;
  return { user, supabase: await createSupabaseServerClient() };
}

type RpcResponse<T> = { data: T | null; error: { code?: string; message?: string } | null };

async function run<T>(call: () => PromiseLike<RpcResponse<T>>, options: { refresh?: boolean } = {}) {
  const { data, error } = await call();
  if (error) return { ok: false as const, error: dbError(error) };
  if (options.refresh !== false) refresh();
  return { ok: true as const, data: data ?? undefined };
}

// --- Regeln ---------------------------------------------------------------------------------

export async function acceptRulesAction(): Promise<CommunityResult> {
  const ctx = await rpcClient();
  if (!ctx) return { ok: false, error: "notAllowed" };
  const result = await run(() => ctx.supabase.rpc("accept_community_rules"));
  return result.ok ? { ok: true } : result;
}

// --- Beiträge ---------------------------------------------------------------------------------

export async function createPostAction(input: PostInput): Promise<CommunityResult<{ id: string; pending: boolean }>> {
  const ctx = await rpcClient();
  if (!ctx) return { ok: false, error: "notAllowed" };
  const parsed = postSchema.safeParse(input);
  if (!parsed.success) return { ok: false, error: "invalidInput" };
  const { groupId, category, body, anonymous, poll } = parsed.data;
  const result = await run(() =>
    ctx.supabase.rpc("create_post", {
      p_group: groupId,
      p_category: category,
      p_body: body,
      p_anonymous: anonymous,
      ...(poll
        ? {
            p_poll_question: poll.question,
            p_poll_options: poll.options,
            ...(poll.days ? { p_poll_days: poll.days } : {}),
          }
        : {}),
    }),
  );
  if (!result.ok) return result;
  const data = (result.data ?? {}) as { id?: string; status?: string };
  // KI-Hinweis für die Moderation (nur falls eingeschaltet und nur für Erwachsene; prüft die Datenbank).
  if (data.id) after(() => flagCommunityText("post", String(data.id)));
  return { ok: true, data: { id: String(data.id ?? ""), pending: data.status === "pending" } };
}

export async function updatePostAction(
  input: z.input<typeof postUpdateSchema>,
): Promise<CommunityResult<{ pending: boolean }>> {
  const ctx = await rpcClient();
  if (!ctx) return { ok: false, error: "notAllowed" };
  const parsed = postUpdateSchema.safeParse(input);
  if (!parsed.success) return { ok: false, error: "invalidInput" };
  const result = await run(() =>
    ctx.supabase.rpc("update_post", {
      p_post: parsed.data.postId,
      p_body: parsed.data.body,
      p_category: parsed.data.category,
    }),
  );
  if (!result.ok) return result;
  const data = (result.data ?? {}) as { status?: string };
  return { ok: true, data: { pending: data.status === "pending" } };
}

export async function deletePostAction(postId: string): Promise<CommunityResult> {
  const ctx = await rpcClient();
  const id = idSchema.safeParse(postId);
  if (!ctx || !id.success) return { ok: false, error: "notAllowed" };
  const result = await run(() => ctx.supabase.rpc("delete_post", { p_post: id.data }));
  return result.ok ? { ok: true } : result;
}

export async function createCommentAction(
  input: z.input<typeof commentSchema>,
): Promise<CommunityResult<{ pending: boolean }>> {
  const ctx = await rpcClient();
  if (!ctx) return { ok: false, error: "notAllowed" };
  const parsed = commentSchema.safeParse(input);
  if (!parsed.success) return { ok: false, error: "invalidInput" };
  const result = await run(() =>
    ctx.supabase.rpc("create_comment", {
      p_post: parsed.data.postId,
      p_body: parsed.data.body,
      p_anonymous: parsed.data.anonymous,
    }),
  );
  if (!result.ok) return result;
  const data = (result.data ?? {}) as { id?: string; status?: string };
  if (data.id) after(() => flagCommunityText("comment", String(data.id)));
  return { ok: true, data: { pending: data.status === "pending" } };
}

export async function deleteCommentAction(commentId: string): Promise<CommunityResult> {
  const ctx = await rpcClient();
  const id = idSchema.safeParse(commentId);
  if (!ctx || !id.success) return { ok: false, error: "notAllowed" };
  const result = await run(() => ctx.supabase.rpc("delete_comment", { p_comment: id.data }));
  return result.ok ? { ok: true } : result;
}

const reactionSchema = z.object({ postId: z.uuid(), kind: z.enum(REACTIONS).nullable() });

export async function setReactionAction(postId: string, kind: string | null): Promise<CommunityResult> {
  const ctx = await rpcClient();
  const parsed = reactionSchema.safeParse({ postId, kind });
  if (!ctx || !parsed.success) return { ok: false, error: "invalidInput" };
  const result = await run(() =>
    ctx.supabase.rpc("set_reaction", {
      p_post: parsed.data.postId,
      // Entfernen: Datenbank erwartet NULL.
      p_kind: parsed.data.kind as string,
    }),
  );
  return result.ok ? { ok: true } : result;
}

export async function toggleSaveAction(postId: string): Promise<CommunityResult<{ saved: boolean }>> {
  const ctx = await rpcClient();
  const id = idSchema.safeParse(postId);
  if (!ctx || !id.success) return { ok: false, error: "notAllowed" };
  const result = await run(() => ctx.supabase.rpc("toggle_save", { p_post: id.data }));
  return result.ok ? { ok: true, data: { saved: Boolean(result.data) } } : result;
}

export async function hidePostAction(postId: string): Promise<CommunityResult> {
  const ctx = await rpcClient();
  const id = idSchema.safeParse(postId);
  if (!ctx || !id.success) return { ok: false, error: "notAllowed" };
  const result = await run(() => ctx.supabase.rpc("hide_post", { p_post: id.data }));
  return result.ok ? { ok: true } : result;
}

export async function votePollAction(postId: string, option: number): Promise<CommunityResult> {
  const ctx = await rpcClient();
  const parsed = z.object({ postId: z.uuid(), option: z.number().int().min(1).max(6) }).safeParse({ postId, option });
  if (!ctx || !parsed.success) return { ok: false, error: "invalidInput" };
  const result = await run(() =>
    ctx.supabase.rpc("vote_poll", { p_post: parsed.data.postId, p_option: parsed.data.option }),
  );
  return result.ok ? { ok: true } : result;
}

// --- Melden und Blockieren --------------------------------------------------------------------

export async function reportAction(input: ReportInput): Promise<CommunityResult> {
  const ctx = await rpcClient();
  if (!ctx) return { ok: false, error: "notAllowed" };
  const parsed = reportSchema.safeParse(input);
  if (!parsed.success) return { ok: false, error: "invalidInput" };
  const result = await run(
    () =>
      ctx.supabase.rpc("report_content", {
        p_type: parsed.data.type,
        p_id: parsed.data.id,
        p_reason: parsed.data.reason,
        ...(parsed.data.note ? { p_note: parsed.data.note } : {}),
      }),
    { refresh: false },
  );
  return result.ok ? { ok: true } : result;
}

export async function blockUserAction(userId: string): Promise<CommunityResult> {
  const ctx = await rpcClient();
  const id = idSchema.safeParse(userId);
  if (!ctx || !id.success) return { ok: false, error: "notAllowed" };
  const result = await run(() => ctx.supabase.rpc("block_user", { p_user: id.data }));
  return result.ok ? { ok: true } : result;
}

export async function unblockUserAction(userId: string): Promise<CommunityResult> {
  const ctx = await rpcClient();
  const id = idSchema.safeParse(userId);
  if (!ctx || !id.success) return { ok: false, error: "notAllowed" };
  const result = await run(() => ctx.supabase.rpc("unblock_user", { p_user: id.data }));
  return result.ok ? { ok: true } : result;
}

export async function markNoticesReadAction(): Promise<CommunityResult> {
  const ctx = await rpcClient();
  if (!ctx) return { ok: false, error: "notAllowed" };
  const result = await run(() => ctx.supabase.rpc("mark_notices_read"));
  return result.ok ? { ok: true } : result;
}

// --- Moderation ------------------------------------------------------------------------------

export async function moderateAction(input: z.input<typeof moderateSchema>): Promise<CommunityResult> {
  const ctx = await rpcClient();
  if (!ctx) return { ok: false, error: "notAllowed" };
  const parsed = moderateSchema.safeParse(input);
  if (!parsed.success) return { ok: false, error: "invalidInput" };
  const result = await run(() =>
    ctx.supabase.rpc("moderate_content", {
      p_type: parsed.data.type,
      p_id: parsed.data.id,
      p_action: parsed.data.action,
      ...(parsed.data.reason ? { p_reason: parsed.data.reason } : {}),
    }),
  );
  return result.ok ? { ok: true } : result;
}

export async function moderateMessageAction(messageId: string, action: "hide" | "restore"): Promise<CommunityResult> {
  const ctx = await rpcClient();
  const parsed = z.object({ id: z.uuid(), action: z.enum(["hide", "restore"]) }).safeParse({ id: messageId, action });
  if (!ctx || !parsed.success) return { ok: false, error: "invalidInput" };
  const result = await run(() =>
    ctx.supabase.rpc("moderate_message", { p_message: parsed.data.id, p_action: parsed.data.action }),
  );
  return result.ok ? { ok: true } : result;
}

export async function resolveReportAction(input: z.input<typeof resolveSchema>): Promise<CommunityResult> {
  const ctx = await rpcClient();
  if (!ctx) return { ok: false, error: "notAllowed" };
  const parsed = resolveSchema.safeParse(input);
  if (!parsed.success) return { ok: false, error: "invalidInput" };
  const result = await run(() =>
    ctx.supabase.rpc("resolve_report", {
      p_report: parsed.data.reportId,
      p_status: parsed.data.status,
      p_action: parsed.data.action,
      ...(parsed.data.note ? { p_note: parsed.data.note } : {}),
    }),
  );
  return result.ok ? { ok: true } : result;
}

export type RevealedAuthor = { userId: string; name: string | null; accountKind: string; schools: string[] };

/** Urheberschaft aufdecken (nur Moderation, Begründung Pflicht, protokolliert). Ergebnis wird nicht gespeichert. */
export async function revealAuthorAction(
  input: z.input<typeof revealSchema>,
): Promise<CommunityResult<RevealedAuthor>> {
  const ctx = await rpcClient();
  if (!ctx) return { ok: false, error: "notAllowed" };
  const parsed = revealSchema.safeParse(input);
  if (!parsed.success) return { ok: false, error: "invalidInput" };
  const { data, error } = await ctx.supabase.rpc("reveal_author", {
    p_report: parsed.data.reportId,
    p_reason: parsed.data.reason,
  });
  const row = data?.[0];
  if (error || !row) return { ok: false, error: dbError(error) };
  return {
    ok: true,
    data: {
      userId: row.user_id,
      name: row.display_name ?? null,
      accountKind: row.account_kind,
      schools: row.schools ?? [],
    },
  };
}

export async function restrictUserAction(input: z.input<typeof restrictSchema>): Promise<CommunityResult> {
  const ctx = await rpcClient();
  if (!ctx) return { ok: false, error: "notAllowed" };
  const parsed = restrictSchema.safeParse(input);
  if (!parsed.success) return { ok: false, error: "invalidInput" };
  const result = await run(() =>
    ctx.supabase.rpc("restrict_user", {
      p_user: parsed.data.userId,
      p_days: parsed.data.days,
      p_reason: parsed.data.reason,
    }),
  );
  return result.ok ? { ok: true } : result;
}

export async function liftRestrictionAction(restrictionId: string): Promise<CommunityResult> {
  const ctx = await rpcClient();
  const id = idSchema.safeParse(restrictionId);
  if (!ctx || !id.success) return { ok: false, error: "notAllowed" };
  const result = await run(() => ctx.supabase.rpc("lift_restriction", { p_restriction: id.data }));
  return result.ok ? { ok: true } : result;
}

// --- Gruppen ----------------------------------------------------------------------------------

export async function createGroupAction(input: GroupInput): Promise<CommunityResult<{ id: string }>> {
  const ctx = await rpcClient();
  if (!ctx || !ctx.user.roles.includes("teacher")) return { ok: false, error: "notAllowed" };
  const parsed = groupSchema.safeParse(input);
  if (!parsed.success) return { ok: false, error: "invalidInput" };
  const result = await run(() =>
    ctx.supabase.rpc("create_group", {
      p_school: parsed.data.schoolId,
      p_kind: "custom",
      p_title: parsed.data.title,
      ...(parsed.data.description ? { p_description: parsed.data.description } : {}),
      p_allow_anonymous: parsed.data.allowAnonymous,
      p_members: parsed.data.members,
    }),
  );
  return result.ok ? { ok: true, data: { id: String(result.data) } } : result;
}

export async function updateGroupAction(input: GroupSettingsInput): Promise<CommunityResult> {
  const ctx = await rpcClient();
  if (!ctx) return { ok: false, error: "notAllowed" };
  const parsed = groupSettingsSchema.safeParse(input);
  if (!parsed.success) return { ok: false, error: "invalidInput" };
  const d = parsed.data;
  const result = await run(() =>
    ctx.supabase.rpc("update_group", {
      p_group: d.groupId,
      p_title: d.title ?? "",
      p_description: d.description ?? "",
      p_allow_anonymous: d.allowAnonymous,
      p_posting_enabled: d.postingEnabled,
      p_moderation_mode: d.moderationMode,
      p_archived: d.archived,
    }),
  );
  return result.ok ? { ok: true } : result;
}

export async function setGroupMembersAction(groupId: string, members: string[]): Promise<CommunityResult> {
  const ctx = await rpcClient();
  const parsed = z.object({ groupId: z.uuid(), members: z.array(z.uuid()).max(200) }).safeParse({ groupId, members });
  if (!ctx || !parsed.success) return { ok: false, error: "invalidInput" };
  const result = await run(() =>
    ctx.supabase.rpc("set_group_members", { p_group: parsed.data.groupId, p_members: parsed.data.members }),
  );
  return result.ok ? { ok: true } : result;
}

// --- Nachrichten ------------------------------------------------------------------------------

export async function sendMessageAction(input: z.input<typeof messageSchema>): Promise<CommunityResult> {
  const ctx = await rpcClient();
  if (!ctx) return { ok: false, error: "notAllowed" };
  const parsed = messageSchema.safeParse(input);
  if (!parsed.success) return { ok: false, error: "invalidInput" };
  const result = await run(
    () => ctx.supabase.rpc("send_message", { p_conversation: parsed.data.conversationId, p_body: parsed.data.body }),
    { refresh: false },
  );
  return result.ok ? { ok: true } : result;
}

/** Neu laden nach Realtime-Signal oder eigenem Senden; markiert zugleich als gelesen. */
export async function loadMessagesAction(conversationId: string): Promise<CommunityResult<ChatMessage[]>> {
  const ctx = await rpcClient();
  const id = idSchema.safeParse(conversationId);
  if (!ctx || !id.success) return { ok: false, error: "notAllowed" };
  const messages = await getMessages(id.data);
  await ctx.supabase.rpc("mark_conversation_read", { p_conversation: id.data });
  return { ok: true, data: messages };
}

export async function startDirectAction(userId: string): Promise<CommunityResult<{ id: string }>> {
  const ctx = await rpcClient();
  const id = idSchema.safeParse(userId);
  if (!ctx || !id.success) return { ok: false, error: "notAllowed" };
  const result = await run(() => ctx.supabase.rpc("start_direct_conversation", { p_user: id.data }), {
    refresh: false,
  });
  return result.ok ? { ok: true, data: { id: String(result.data) } } : result;
}

export async function setSchoolCommunicationAction(
  input: z.input<typeof schoolCommunicationSchema>,
): Promise<CommunityResult> {
  const ctx = await rpcClient();
  if (!ctx) return { ok: false, error: "notAllowed" };
  const parsed = schoolCommunicationSchema.safeParse(input);
  if (!parsed.success) return { ok: false, error: "invalidInput" };
  const result = await run(() =>
    ctx.supabase.rpc("set_school_communication", {
      p_school: parsed.data.schoolId,
      p_community: parsed.data.community,
      p_messaging: parsed.data.messaging,
      p_student_direct: parsed.data.studentDirect,
    }),
  );
  return result.ok ? { ok: true } : result;
}
