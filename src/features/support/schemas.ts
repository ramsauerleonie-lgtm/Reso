import { z } from "zod";

/** Support – Themen, Zustände und Eingabeprüfung (gleiche Grenzen wie in der Datenbank). */
export const TOPICS = [
  "classes",
  "access",
  "products",
  "analytics",
  "technical",
  "privacy",
  "feedback",
  "other",
] as const;
export type Topic = (typeof TOPICS)[number];
export const TICKET_STATUSES = ["open", "in_progress", "waiting", "resolved", "closed"] as const;
export type TicketStatus = (typeof TICKET_STATUSES)[number];
export const PRIORITIES = ["low", "normal", "high", "urgent"] as const;
export type Priority = (typeof PRIORITIES)[number];

export const ATTACHMENT_MIMES = ["image/jpeg", "image/png", "image/webp", "application/pdf"] as const;
export const ATTACHMENT_MAX_BYTES = 5 * 1024 * 1024;
export const ATTACHMENTS_PER_TICKET = 5;

export const ticketSchema = z.object({
  topic: z.enum(TOPICS),
  subject: z.string().trim().min(3).max(120),
  body: z.string().trim().min(1).max(5000),
});
export type TicketInput = z.input<typeof ticketSchema>;

export const messageSchema = z.object({
  ticketId: z.guid(),
  body: z.string().trim().min(1).max(5000),
  internal: z.boolean(),
});

export const ticketUpdateSchema = z.object({
  ticketId: z.guid(),
  status: z.enum(TICKET_STATUSES),
  priority: z.enum(PRIORITIES),
  assigneeId: z.guid().nullable(),
});

export const attachmentSchema = z.object({
  ticketId: z.guid(),
  mime: z.enum(ATTACHMENT_MIMES),
  size: z.number().int().min(1).max(ATTACHMENT_MAX_BYTES),
  name: z.string().trim().max(200),
});

/** Prüft eine Datei vor dem Hochladen (Typ, Größe) – verbindlich prüft die Datenbank. */
export function attachmentProblem(file: { type: string; size: number }): "type" | "size" | null {
  if (!(ATTACHMENT_MIMES as readonly string[]).includes(file.type)) return "type";
  if (file.size <= 0 || file.size > ATTACHMENT_MAX_BYTES) return "size";
  return null;
}
