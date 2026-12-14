import { z } from "zod";

/** Feedback (§32) – ohne Namen; gespeichert wird nur die Rolle. */
export const FEEDBACK_TARGETS = ["app", "program", "module", "content", "exercise"] as const;
export type FeedbackTarget = (typeof FEEDBACK_TARGETS)[number];
export const FEEDBACK_KINDS = ["feedback", "suggestion"] as const;
export type FeedbackKind = (typeof FEEDBACK_KINDS)[number];
export const FEEDBACK_STATUSES = ["new", "read", "done"] as const;
export type FeedbackStatus = (typeof FEEDBACK_STATUSES)[number];

export const feedbackSchema = z
  .object({
    targetType: z.enum(FEEDBACK_TARGETS),
    targetId: z.uuid().nullable(),
    kind: z.enum(FEEDBACK_KINDS),
    rating: z.number().int().min(1).max(5).nullable(),
    body: z.string().max(2000),
  })
  .refine((f) => (f.targetType === "app") === (f.targetId === null), { path: ["targetId"] })
  .refine((f) => f.rating !== null || f.body.trim().length > 0, { path: ["body"], message: "empty" });
export type FeedbackInput = z.input<typeof feedbackSchema>;
