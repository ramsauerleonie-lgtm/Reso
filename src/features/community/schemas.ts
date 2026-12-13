import { z } from "zod";

/** Community und Nachrichten – Konstanten und Eingabeschemas (Server und Client). */

export const REACTIONS = ["heart", "thanks", "strong", "idea"] as const;
export type Reaction = (typeof REACTIONS)[number];

export const REPORT_REASONS = ["bullying", "inappropriate", "personal_data", "spam", "other"] as const;
export type ReportReason = (typeof REPORT_REASONS)[number];

export const GROUP_KINDS = ["class", "school", "program", "custom", "students_global", "teachers", "parents"] as const;
export type GroupKind = (typeof GROUP_KINDS)[number];

export const NOTICE_KINDS = [
  "approved",
  "rejected",
  "hidden",
  "removed",
  "author_revealed",
  "restricted",
  "report_handled",
] as const;
export type NoticeKind = (typeof NOTICE_KINDS)[number];

/** Abschnitte der Community-Regeln (Texte in messages, als Entwurf gekennzeichnet). */
export const RULE_KEYS = ["respect", "privacy", "noPressure", "help", "anonymity", "moderation"] as const;

export const LIMITS = {
  post: 2000,
  comment: 1000,
  message: 2000,
  pollQuestion: 200,
  pollOption: 80,
  reportNote: 500,
  reason: 500,
  groupTitle: 80,
  groupDescription: 300,
} as const;

const id = z.uuid();
const text = (max: number, min = 1) =>
  z
    .string()
    .transform((v) => v.trim())
    .pipe(z.string().min(min).max(max));

export const pollSchema = z
  .object({
    question: text(LIMITS.pollQuestion, 2),
    options: z.array(text(LIMITS.pollOption)).min(2).max(6),
    days: z.number().int().min(1).max(30).nullable(),
  })
  .refine((p) => new Set(p.options.map((o) => o.toLowerCase())).size === p.options.length, {
    message: "duplicate",
    path: ["options"],
  });

export const postSchema = z.object({
  groupId: id,
  category: z.string().regex(/^[a-z_]{2,30}$/),
  body: text(LIMITS.post),
  anonymous: z.boolean().default(false),
  poll: pollSchema.nullable().default(null),
});
export type PostInput = z.input<typeof postSchema>;

export const postUpdateSchema = z.object({
  postId: id,
  category: z.string().regex(/^[a-z_]{2,30}$/),
  body: text(LIMITS.post),
});

export const commentSchema = z.object({
  postId: id,
  body: text(LIMITS.comment),
  anonymous: z.boolean().default(false),
});

export const reportSchema = z.object({
  type: z.enum(["post", "comment", "message"]),
  id,
  reason: z.enum(REPORT_REASONS),
  note: z
    .string()
    .max(LIMITS.reportNote)
    .transform((v) => v.trim() || null)
    .nullable()
    .default(null),
});
export type ReportInput = z.input<typeof reportSchema>;

export const messageSchema = z.object({
  conversationId: id,
  body: text(LIMITS.message),
});

export const moderateSchema = z.object({
  type: z.enum(["post", "comment"]),
  id,
  action: z.enum(["approve", "reject", "hide", "restore", "remove", "pin", "unpin"]),
  reason: z
    .string()
    .max(LIMITS.reason)
    .transform((v) => v.trim() || null)
    .nullable()
    .default(null),
});

export const resolveSchema = z.object({
  reportId: id,
  status: z.enum(["resolved", "dismissed"]),
  action: z.enum(["none", "hide", "remove"]),
  note: z
    .string()
    .max(LIMITS.reason)
    .transform((v) => v.trim() || null)
    .nullable()
    .default(null),
});

export const revealSchema = z.object({ reportId: id, reason: text(LIMITS.reason, 10) });

export const restrictSchema = z.object({
  userId: id,
  days: z.number().int().min(1).max(30),
  reason: text(LIMITS.reason, 10),
});

export const groupSchema = z.object({
  schoolId: id,
  title: text(LIMITS.groupTitle, 2),
  description: z
    .string()
    .max(LIMITS.groupDescription)
    .transform((v) => v.trim() || null)
    .nullable()
    .default(null),
  allowAnonymous: z.boolean().default(true),
  members: z.array(id).max(200).default([]),
});
export type GroupInput = z.input<typeof groupSchema>;

export const groupSettingsSchema = z.object({
  groupId: id,
  title: z
    .string()
    .max(LIMITS.groupTitle)
    .transform((v) => v.trim())
    .nullable()
    .default(null),
  description: z
    .string()
    .max(LIMITS.groupDescription)
    .transform((v) => v.trim() || null)
    .nullable()
    .default(null),
  allowAnonymous: z.boolean(),
  postingEnabled: z.boolean(),
  moderationMode: z.enum(["post", "pre"]),
  archived: z.boolean().default(false),
});
export type GroupSettingsInput = z.input<typeof groupSettingsSchema>;

export const schoolCommunicationSchema = z.object({
  schoolId: id,
  community: z.boolean(),
  messaging: z.boolean(),
  studentDirect: z.boolean(),
});

/** Gruppen, deren Name aus der Art abgeleitet wird (übersetzt im Client). */
export function isGlobalGroup(kind: GroupKind) {
  return kind === "students_global" || kind === "teachers" || kind === "parents";
}

/** Räume mit Schüler:innen: Erwachsene werden dort als Lehrkraft gekennzeichnet. */
export function isStudentSpace(kind: GroupKind) {
  return kind !== "teachers" && kind !== "parents";
}
