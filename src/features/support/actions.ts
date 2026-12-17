"use server";

import { refresh } from "next/cache";
import { z } from "zod";
import { getCurrentUser } from "@/lib/auth/session";
import { createSupabaseAdminClient } from "@/lib/supabase/admin";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { attachmentSchema, messageSchema, ticketSchema, ticketUpdateSchema, type TicketInput } from "./schemas";

/**
 * Support – Schreibwege. Rechte, Grenzen (Rate-Limit, offene Tickets, Anhänge nur für Erwachsene)
 * und Protokoll liegen in den Datenbankfunktionen; hier Sitzung + Zod.
 */

export type SupportError =
  "notAllowed" | "invalidInput" | "closed" | "limitReached" | "notFound" | "demoReadOnly" | "generic";
export type SupportResult<T = undefined> = { ok: true; data?: T } | { ok: false; error: SupportError };

const BUCKET = "support-attachments";

function dbError(error: { code?: string } | null): SupportError {
  switch (error?.code) {
    case "42501":
      return "notAllowed";
    case "22023":
      return "invalidInput";
    case "RS423":
      return "closed";
    case "RS429":
      return "limitReached";
    case "P0002":
      return "notFound";
    case "RS451":
      return "demoReadOnly";
    default:
      return "generic";
  }
}

async function call<T>(fn: string, args: Record<string, unknown>): Promise<SupportResult<T>> {
  if (!(await getCurrentUser())) return { ok: false, error: "notAllowed" };
  const supabase = await createSupabaseServerClient();
  const { data, error } = await (
    supabase.rpc as unknown as (
      f: string,
      a: Record<string, unknown>,
    ) => Promise<{ data: T; error: { code?: string } | null }>
  )(fn, args);
  if (error) return { ok: false, error: dbError(error) };
  refresh();
  return { ok: true, data };
}

export async function createTicketAction(input: TicketInput): Promise<SupportResult<string>> {
  const v = ticketSchema.safeParse(input);
  if (!v.success) return { ok: false, error: "invalidInput" };
  return call<string>("create_support_ticket", {
    p_topic: v.data.topic,
    p_subject: v.data.subject,
    p_body: v.data.body,
  });
}

export async function addMessageAction(input: z.input<typeof messageSchema>): Promise<SupportResult> {
  const v = messageSchema.safeParse(input);
  if (!v.success) return { ok: false, error: "invalidInput" };
  const r = await call("add_support_message", {
    p_ticket: v.data.ticketId,
    p_body: v.data.body,
    p_internal: v.data.internal,
  });
  return r.ok ? { ok: true } : r;
}

export async function closeMyTicketAction(ticketId: string): Promise<SupportResult> {
  const v = z.guid().safeParse(ticketId);
  if (!v.success) return { ok: false, error: "invalidInput" };
  return call("close_my_support_ticket", { p_ticket: v.data });
}

export async function updateTicketAction(input: z.input<typeof ticketUpdateSchema>): Promise<SupportResult> {
  const v = ticketUpdateSchema.safeParse(input);
  if (!v.success) return { ok: false, error: "invalidInput" };
  return call("update_support_ticket", {
    p_ticket: v.data.ticketId,
    p_status: v.data.status,
    p_priority: v.data.priority,
    p_assignee: v.data.assigneeId,
  });
}

/** Anhang vorbereiten: Datenbank prüft Recht (keine Schüler:innen), Typ, Größe, Anzahl; dann Upload-URL. */
export async function createAttachmentAction(
  input: z.input<typeof attachmentSchema>,
): Promise<SupportResult<{ id: string; uploadUrl: string }>> {
  const v = attachmentSchema.safeParse(input);
  if (!v.success) return { ok: false, error: "invalidInput" };
  const created = await call<{ id: string; path: string }>("create_support_attachment", {
    p_ticket: v.data.ticketId,
    p_mime: v.data.mime,
    p_size: v.data.size,
    p_name: v.data.name,
  });
  if (!created.ok) return created;
  if (!created.data) return { ok: false, error: "generic" };
  const { data, error } = await createSupabaseAdminClient()
    .storage.from(BUCKET)
    .createSignedUploadUrl(created.data.path);
  if (error || !data?.signedUrl) return { ok: false, error: "generic" };
  return { ok: true, data: { id: created.data.id, uploadUrl: data.signedUrl } };
}

/** Anhang abschließen, sobald die Datei nachweislich im Speicher liegt. */
export async function finishAttachmentAction(attachmentId: string): Promise<SupportResult> {
  const v = z.guid().safeParse(attachmentId);
  if (!v.success) return { ok: false, error: "invalidInput" };
  if (!(await getCurrentUser())) return { ok: false, error: "notAllowed" };
  const admin = createSupabaseAdminClient();
  // Pfad nur serverseitig ermitteln (Anhang gehört der handelnden Person, Status „pending“).
  const supabase = await createSupabaseServerClient();
  const { data: user } = await supabase.auth.getUser();
  const { data: row } = await admin
    .from("support_attachments")
    .select("storage_path, uploaded_by, status")
    .eq("id", v.data)
    .maybeSingle();
  if (!row || row.uploaded_by !== user.user?.id || row.status !== "pending") return { ok: false, error: "notFound" };
  const path = row.storage_path;
  const folder = path.slice(0, path.lastIndexOf("/"));
  const name = path.slice(path.lastIndexOf("/") + 1);
  const { data: found } = await admin.storage.from(BUCKET).list(folder, { search: name, limit: 1 });
  if (!found?.some((f) => f.name === name)) return { ok: false, error: "notFound" };
  return call("support_attachment_ready", { p_id: v.data });
}
