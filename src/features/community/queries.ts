import "server-only";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import type { GroupKind, NoticeKind, Reaction } from "./schemas";

/**
 * Community und Nachrichten: alle Abfragen laufen über geprüfte RPCs mit der
 * Sitzung der Person. Beiträge/Kommentare sind nicht direkt lesbar, damit die
 * Urheberschaft anonymer Beiträge geschützt bleibt.
 */

export type CommunityStatus = {
  rulesVersion: string;
  accepted: boolean;
  restrictedUntil: string | null;
  unreadNotices: number;
  unreadMessages: number;
  isModerator: boolean;
  moderationOpen: number;
};

export type Group = {
  id: string;
  kind: GroupKind;
  title: string | null;
  schoolName: string | null;
  description: string | null;
  moderationMode: "post" | "pre";
  allowAnonymous: boolean;
  postingEnabled: boolean;
  canModerate: boolean;
  postCount: number;
  lastActivityAt: string | null;
};

export type Poll = {
  question: string;
  options: string[];
  counts: number[];
  myVote: number | null;
  closesAt: string | null;
  closed: boolean;
};

export type Post = {
  id: string;
  groupId: string;
  category: string;
  body: string;
  anonymous: boolean;
  authorId: string | null;
  authorName: string | null;
  authorKind: "adult" | "student" | null;
  mine: boolean;
  status: "pending" | "published";
  pinned: boolean;
  edited: boolean;
  createdAt: string;
  commentCount: number;
  reactions: Partial<Record<Reaction, number>>;
  myReaction: Reaction | null;
  saved: boolean;
  poll: Poll | null;
};

export type Comment = {
  id: string;
  body: string;
  anonymous: boolean;
  authorId: string | null;
  authorName: string | null;
  authorKind: "adult" | "student" | null;
  mine: boolean;
  status: "pending" | "published";
  createdAt: string;
};

export type Category = { key: string; label: string };

async function client() {
  return createSupabaseServerClient();
}

export async function getCommunityStatus(): Promise<CommunityStatus> {
  const supabase = await client();
  const { data } = await supabase.rpc("my_community_status");
  const s = (data ?? {}) as Partial<CommunityStatus>;
  return {
    rulesVersion: s.rulesVersion ?? "",
    accepted: s.accepted ?? false,
    restrictedUntil: s.restrictedUntil ?? null,
    unreadNotices: Number(s.unreadNotices ?? 0),
    unreadMessages: Number(s.unreadMessages ?? 0),
    isModerator: s.isModerator ?? false,
    moderationOpen: Number(s.moderationOpen ?? 0),
  };
}

type GroupRow = {
  id: string;
  kind: string;
  title: string | null;
  school_name: string | null;
  description: string | null;
  moderation_mode: string;
  allow_anonymous: boolean;
  posting_enabled: boolean;
  can_moderate: boolean;
  post_count: number;
  last_activity_at: string | null;
};

function toGroup(row: GroupRow): Group {
  return {
    id: row.id,
    kind: row.kind as GroupKind,
    title: row.title ?? null,
    schoolName: row.school_name ?? null,
    description: row.description ?? null,
    moderationMode: row.moderation_mode === "pre" ? "pre" : "post",
    allowAnonymous: row.allow_anonymous,
    postingEnabled: row.posting_enabled,
    canModerate: row.can_moderate,
    postCount: Number(row.post_count ?? 0),
    lastActivityAt: row.last_activity_at ?? null,
  };
}

export async function getMyGroups(): Promise<Group[]> {
  const supabase = await client();
  const { data } = await supabase.rpc("my_groups");
  return (data ?? []).map(toGroup);
}

export async function getGroup(groupId: string): Promise<Group | null> {
  const supabase = await client();
  const { data } = await supabase.rpc("my_groups", { p_group: groupId });
  const row = data?.[0];
  return row ? toGroup(row) : null;
}

export async function getCategories(locale: string): Promise<Category[]> {
  const supabase = await client();
  const { data } = await supabase
    .from("community_categories")
    .select("key, label_de, label_en")
    .eq("active", true)
    .order("sort_order");
  return (data ?? []).map((c) => ({ key: c.key, label: locale === "en" ? c.label_en : c.label_de }));
}

type PostRow = {
  id: string;
  group_id: string;
  category_key: string;
  body: string;
  is_anonymous: boolean;
  author_id: string | null;
  author_name: string | null;
  author_kind: string | null;
  is_mine: boolean;
  status: string;
  pinned_at: string | null;
  edited_at: string | null;
  created_at: string;
  comment_count: number;
  reactions: unknown;
  my_reaction: string | null;
  saved: boolean;
  poll: unknown;
};

function toPoll(value: unknown): Poll | null {
  if (!value || typeof value !== "object") return null;
  const p = value as Record<string, unknown>;
  const options = Array.isArray(p.options) ? p.options.map(String) : [];
  const counts = Array.isArray(p.counts) ? p.counts.map(Number) : options.map(() => 0);
  return {
    question: String(p.question ?? ""),
    options,
    counts,
    myVote: typeof p.myVote === "number" ? p.myVote : null,
    closesAt: typeof p.closesAt === "string" ? p.closesAt : null,
    closed: p.closed === true,
  };
}

function toPost(row: PostRow): Post {
  const reactions = (row.reactions && typeof row.reactions === "object" ? row.reactions : {}) as Post["reactions"];
  return {
    id: row.id,
    groupId: row.group_id,
    category: row.category_key,
    body: row.body,
    anonymous: row.is_anonymous,
    authorId: row.author_id ?? null,
    authorName: row.author_name ?? null,
    authorKind: row.author_kind === "adult" || row.author_kind === "student" ? row.author_kind : null,
    mine: row.is_mine,
    status: row.status === "pending" ? "pending" : "published",
    pinned: Boolean(row.pinned_at),
    edited: Boolean(row.edited_at),
    createdAt: row.created_at,
    commentCount: Number(row.comment_count ?? 0),
    reactions,
    myReaction: (row.my_reaction as Reaction | null) ?? null,
    saved: row.saved,
    poll: toPoll(row.poll),
  };
}

export const FEED_PAGE_SIZE = 20;

export async function getFeed(groupId: string, options: { category?: string; before?: string } = {}) {
  const supabase = await client();
  const { data } = await supabase.rpc("group_feed", {
    p_group: groupId,
    ...(options.category ? { p_category: options.category } : {}),
    ...(options.before ? { p_before: options.before } : {}),
    p_limit: FEED_PAGE_SIZE,
  });
  const posts = (data ?? []).map(toPost);
  const unpinned = posts.filter((p) => !p.pinned);
  const nextBefore = posts.length >= FEED_PAGE_SIZE ? (unpinned.at(-1)?.createdAt ?? null) : null;
  return { posts, nextBefore };
}

export async function getPost(postId: string): Promise<Post | null> {
  const supabase = await client();
  const { data } = await supabase.rpc("post_detail", { p_post: postId });
  const row = data?.[0];
  return row ? toPost(row) : null;
}

export async function getSavedPosts(): Promise<Post[]> {
  const supabase = await client();
  const { data } = await supabase.rpc("saved_posts");
  return (data ?? []).map(toPost);
}

export async function getComments(postId: string): Promise<Comment[]> {
  const supabase = await client();
  const { data } = await supabase.rpc("post_comments", { p_post: postId });
  return (data ?? []).map((c) => ({
    id: c.id,
    body: c.body,
    anonymous: c.is_anonymous,
    authorId: c.author_id ?? null,
    authorName: c.author_name ?? null,
    authorKind: c.author_kind === "adult" || c.author_kind === "student" ? c.author_kind : null,
    mine: c.is_mine,
    status: c.status === "pending" ? "pending" : "published",
    createdAt: c.created_at,
  }));
}

export type Notice = {
  id: string;
  kind: NoticeKind;
  targetType: "post" | "comment" | "message" | null;
  postId: string | null;
  groupId: string | null;
  groupTitle: string | null;
  until: string | null;
  createdAt: string;
  read: boolean;
};

export async function getNotices(): Promise<Notice[]> {
  const supabase = await client();
  const { data } = await supabase.rpc("my_notices");
  return (data ?? []).map((n) => ({
    id: n.id,
    kind: n.kind as NoticeKind,
    targetType: (n.target_type as Notice["targetType"]) ?? null,
    postId: n.post_id ?? null,
    groupId: n.group_id ?? null,
    groupTitle: n.group_title ?? null,
    until: n.until ?? null,
    createdAt: n.created_at,
    read: Boolean(n.read_at),
  }));
}

export async function getBlocks() {
  const supabase = await client();
  const { data } = await supabase.rpc("my_blocks");
  return (data ?? []).map((b) => ({ userId: b.user_id, name: b.display_name ?? null, createdAt: b.created_at }));
}

// --- Nachrichten ------------------------------------------------------------------------

export type Conversation = {
  id: string;
  kind: "class" | "direct" | "group";
  title: string | null;
  otherUserId: string | null;
  schoolName: string | null;
  lastMessageAt: string | null;
  preview: string | null;
  unread: number;
  canSend: boolean;
};

type ConversationRow = {
  id: string;
  kind: string;
  title: string | null;
  other_user_id: string | null;
  school_name: string | null;
  last_message_at: string | null;
  last_message_preview: string | null;
  unread: number;
  can_send: boolean;
};

function toConversation(c: ConversationRow): Conversation {
  return {
    id: c.id,
    kind: c.kind === "class" || c.kind === "group" ? c.kind : "direct",
    title: c.title ?? null,
    otherUserId: c.other_user_id ?? null,
    schoolName: c.school_name ?? null,
    lastMessageAt: c.last_message_at ?? null,
    preview: c.last_message_preview ?? null,
    unread: Number(c.unread ?? 0),
    canSend: c.can_send,
  };
}

export async function getConversations(): Promise<Conversation[]> {
  const supabase = await client();
  const { data } = await supabase.rpc("my_conversations");
  return (data ?? []).map(toConversation);
}

export async function getConversation(id: string): Promise<Conversation | null> {
  const supabase = await client();
  const { data } = await supabase.rpc("my_conversations", { p_conversation: id });
  const row = data?.[0];
  return row ? toConversation(row) : null;
}

export type ChatMessage = {
  id: string;
  senderId: string;
  senderName: string | null;
  senderKind: "adult" | "student" | null;
  body: string | null;
  hidden: boolean;
  mine: boolean;
  createdAt: string;
};

export async function getMessages(conversationId: string): Promise<ChatMessage[]> {
  const supabase = await client();
  const { data } = await supabase.rpc("conversation_messages", { p_conversation: conversationId, p_limit: 100 });
  return (data ?? []).map((m) => ({
    id: m.id,
    senderId: m.sender_id,
    senderName: m.sender_name ?? null,
    senderKind: m.sender_kind === "adult" || m.sender_kind === "student" ? m.sender_kind : null,
    body: m.body ?? null,
    hidden: m.hidden,
    mine: m.is_mine,
    createdAt: m.created_at,
  }));
}

export type Contact = {
  userId: string;
  name: string | null;
  relation: "classmate" | "colleague" | "parent" | "teacher";
  context: string | null;
};

export async function getContacts(): Promise<Contact[]> {
  const supabase = await client();
  const { data } = await supabase.rpc("message_contacts");
  return (data ?? [])
    .map((c) => ({
      userId: c.user_id,
      name: c.display_name ?? null,
      relation: c.relation as Contact["relation"],
      context: c.context ?? null,
    }))
    .sort((a, b) => (a.name ?? "").localeCompare(b.name ?? ""));
}

// --- Moderation ---------------------------------------------------------------------------

export type QueueItem = {
  type: "post" | "comment";
  id: string;
  postId: string;
  groupId: string;
  groupKind: GroupKind;
  groupTitle: string | null;
  body: string;
  anonymous: boolean;
  authorName: string | null;
  createdAt: string;
};

export async function getModerationQueue(): Promise<QueueItem[]> {
  const supabase = await client();
  const { data } = await supabase.rpc("moderation_queue");
  return (data ?? []).map((q) => ({
    type: q.target_type === "comment" ? "comment" : "post",
    id: q.id,
    postId: q.post_id,
    groupId: q.group_id,
    groupKind: q.group_kind as GroupKind,
    groupTitle: q.group_title ?? null,
    body: q.body,
    anonymous: q.is_anonymous,
    authorName: q.author_name ?? null,
    createdAt: q.created_at,
  }));
}

export type ReportItem = {
  id: string;
  targetType: "post" | "comment" | "message";
  targetId: string;
  postId: string | null;
  groupId: string | null;
  groupKind: GroupKind | null;
  contextTitle: string | null;
  conversationKind: "class" | "direct" | "group" | null;
  body: string | null;
  targetStatus: string | null;
  anonymous: boolean;
  authorName: string | null;
  reason: string;
  note: string | null;
  createdAt: string;
  sameTarget: number;
  canReveal: boolean;
};

export async function getModerationReports(): Promise<ReportItem[]> {
  const supabase = await client();
  const { data } = await supabase.rpc("moderation_reports");
  return (data ?? []).map((r) => ({
    id: r.report_id,
    targetType: r.target_type as ReportItem["targetType"],
    targetId: r.target_id,
    postId: r.post_id ?? null,
    groupId: r.group_id ?? null,
    groupKind: (r.group_kind as GroupKind) ?? null,
    contextTitle: r.context_title ?? null,
    conversationKind: (r.conversation_kind as ReportItem["conversationKind"]) ?? null,
    body: r.body ?? null,
    targetStatus: r.target_status ?? null,
    anonymous: r.is_anonymous,
    authorName: r.author_name ?? null,
    reason: r.reason,
    note: r.note ?? null,
    createdAt: r.created_at,
    sameTarget: Number(r.same_target_reports ?? 1),
    canReveal: r.can_reveal,
  }));
}

export async function getRestrictions() {
  const supabase = await client();
  const { data } = await supabase.rpc("moderation_restrictions");
  return (data ?? []).map((r) => ({
    id: r.id,
    userId: r.user_id,
    name: r.display_name ?? null,
    until: r.until,
    reason: r.reason,
    canLift: r.can_lift,
  }));
}

export async function getMemberCandidates(schoolId: string) {
  const supabase = await client();
  const { data } = await supabase.rpc("community_member_candidates", { p_school: schoolId });
  return (data ?? [])
    .map((c) => ({
      userId: c.user_id,
      name: c.display_name ?? null,
      kind: c.account_kind === "student" ? ("student" as const) : ("adult" as const),
      context: c.context ?? null,
    }))
    .sort((a, b) => (a.name ?? "").localeCompare(b.name ?? ""));
}

export async function getGroupMembers(groupId: string) {
  const supabase = await client();
  const { data } = await supabase.rpc("group_members", { p_group: groupId });
  return (data ?? []).map((m) => m.user_id);
}

export async function getGroupSchool(groupId: string) {
  const supabase = await client();
  const { data } = await supabase.from("community_groups").select("school_id").eq("id", groupId).maybeSingle();
  return data?.school_id ?? null;
}
