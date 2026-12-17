"use server";

import { refresh } from "next/cache";
import { z } from "zod";
import { getCurrentUser } from "@/lib/auth/session";
import { encryptOptional, encryptPrivate, isPrivateContentConfigured } from "@/lib/crypto/private-content";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { openSharedEntry, type SharedEntry } from "./queries";
import {
  checkinSchema,
  goalSchema,
  journalSchema,
  traitSchema,
  type CheckinInput,
  type GoalInput,
  type JournalInput,
} from "./schemas";

/**
 * Persönliche Entwicklung – Schreibwege. Jede Aktion: Sitzung prüfen, Zod-Validierung,
 * Schreiben unter RLS (nur eigene Zeilen). Freitexte werden vor dem Speichern
 * verschlüsselt (src/lib/crypto/private-content.ts).
 */

export type GrowthResult = { ok: true; id?: string; shared?: boolean } | { ok: false; error: GrowthError };
export type GrowthError =
  "notAllowed" | "invalidInput" | "empty" | "limitReached" | "unavailable" | "shareFailed" | "demoReadOnly" | "generic";

const idSchema = z.uuid();

function dbError(code: string | undefined): GrowthError {
  if (code === "42501") return "notAllowed";
  if (code === "RS429") return "limitReached";
  if (code === "23514" || code === "22023") return "invalidInput";
  if (code === "RS451") return "demoReadOnly";
  return "generic";
}

async function session() {
  const user = await getCurrentUser();
  if (!user) return null;
  return user;
}

// --- Check-ins ---------------------------------------------------------------------

function checkinColumns(data: z.output<typeof checkinSchema>, ownerId: string) {
  return {
    energy: data.energy ?? null,
    calm: data.calm ?? null,
    connection: data.connection ?? null,
    confidence: data.confidence ?? null,
    topics: data.topics,
    note_enc: encryptOptional(data.note, ownerId, "checkin.note"),
    reflection_enc: encryptOptional(data.reflection, ownerId, "checkin.reflection"),
  };
}

export async function saveCheckinAction(input: CheckinInput): Promise<GrowthResult> {
  const user = await session();
  if (!user) return { ok: false, error: "notAllowed" };
  const parsed = checkinSchema.safeParse(input);
  if (!parsed.success) {
    return { ok: false, error: parsed.error.issues.some((i) => i.message === "empty") ? "empty" : "invalidInput" };
  }
  if ((parsed.data.note || parsed.data.reflection) && !isPrivateContentConfigured()) {
    return { ok: false, error: "unavailable" };
  }
  const supabase = await createSupabaseServerClient();
  const { data, error } = await supabase
    .from("checkins")
    .insert(checkinColumns(parsed.data, user.id))
    .select("id")
    .single();
  if (error || !data) return { ok: false, error: dbError(error?.code) };

  // Teilen nur auf ausdrücklichen Wunsch, nur mit einer Lehrkraft (DB prüft Klasse und Teilen-Modus).
  if (parsed.data.shareWith) {
    const { error: shareError } = await supabase.rpc("share_entry", {
      p_type: "checkin",
      p_entry: data.id,
      p_teacher: parsed.data.shareWith,
    });
    if (shareError) return { ok: true, id: data.id, shared: false };
    return { ok: true, id: data.id, shared: true };
  }
  return { ok: true, id: data.id };
}

export async function updateCheckinAction(id: string, input: CheckinInput): Promise<GrowthResult> {
  const user = await session();
  const entryId = idSchema.safeParse(id);
  if (!user || !entryId.success) return { ok: false, error: "notAllowed" };
  const parsed = checkinSchema.safeParse({ ...input, shareWith: null });
  if (!parsed.success) {
    return { ok: false, error: parsed.error.issues.some((i) => i.message === "empty") ? "empty" : "invalidInput" };
  }
  if ((parsed.data.note || parsed.data.reflection) && !isPrivateContentConfigured()) {
    return { ok: false, error: "unavailable" };
  }
  const supabase = await createSupabaseServerClient();
  const { data, error } = await supabase
    .from("checkins")
    .update(checkinColumns(parsed.data, user.id))
    .eq("id", entryId.data)
    .select("id");
  if (error) return { ok: false, error: dbError(error.code) };
  if (!data?.length) return { ok: false, error: "notAllowed" };
  refresh();
  return { ok: true, id: entryId.data };
}

export async function deleteCheckinAction(id: string): Promise<GrowthResult> {
  return deleteOwn("checkins", id);
}

// --- Reflexionsbuch --------------------------------------------------------------------

export async function saveJournalAction(input: JournalInput, id?: string): Promise<GrowthResult> {
  const user = await session();
  if (!user) return { ok: false, error: "notAllowed" };
  const parsed = journalSchema.safeParse(input);
  if (!parsed.success) return { ok: false, error: "invalidInput" };
  if (!isPrivateContentConfigured()) return { ok: false, error: "unavailable" };
  const row = {
    kind: parsed.data.kind,
    title_enc: encryptOptional(parsed.data.title, user.id, "journal.title"),
    body_enc: encryptPrivate(parsed.data.body, user.id, "journal.body"),
  };
  const supabase = await createSupabaseServerClient();
  if (id) {
    const entryId = idSchema.safeParse(id);
    if (!entryId.success) return { ok: false, error: "notAllowed" };
    const { data, error } = await supabase.from("journal_entries").update(row).eq("id", entryId.data).select("id");
    if (error) return { ok: false, error: dbError(error.code) };
    if (!data?.length) return { ok: false, error: "notAllowed" };
    refresh();
    return { ok: true, id: entryId.data };
  }
  const { data, error } = await supabase.from("journal_entries").insert(row).select("id").single();
  if (error || !data) return { ok: false, error: dbError(error?.code) };
  return { ok: true, id: data.id };
}

export async function deleteJournalAction(id: string): Promise<GrowthResult> {
  return deleteOwn("journal_entries", id);
}

// --- Teilen ----------------------------------------------------------------------------

const shareSchema = z.object({ type: z.enum(["checkin", "journal"]), entryId: z.uuid(), teacherId: z.uuid() });

export async function shareEntryAction(input: z.input<typeof shareSchema>): Promise<GrowthResult> {
  const user = await session();
  const parsed = shareSchema.safeParse(input);
  if (!user || !parsed.success) return { ok: false, error: "notAllowed" };
  const supabase = await createSupabaseServerClient();
  const { error } = await supabase.rpc("share_entry", {
    p_type: parsed.data.type,
    p_entry: parsed.data.entryId,
    p_teacher: parsed.data.teacherId,
  });
  if (error) return { ok: false, error: error.code === "RS429" ? "limitReached" : "shareFailed" };
  refresh();
  return { ok: true, shared: true };
}

export async function revokeShareAction(shareId: string): Promise<GrowthResult> {
  const user = await session();
  const id = idSchema.safeParse(shareId);
  if (!user || !id.success) return { ok: false, error: "notAllowed" };
  const supabase = await createSupabaseServerClient();
  const { error } = await supabase.rpc("revoke_share", { p_share: id.data });
  if (error) return { ok: false, error: dbError(error.code) };
  refresh();
  return { ok: true };
}

const modeSchema = z.enum(["ask_each_time", "always_private"]);

/** Teilen-Voreinstellung ändern. „Immer privat“ sperrt Teilen auch in der Datenbank. */
export async function setSharingModeAction(mode: string): Promise<GrowthResult> {
  const user = await session();
  const parsed = modeSchema.safeParse(mode);
  if (!user || !parsed.success) return { ok: false, error: "notAllowed" };
  const supabase = await createSupabaseServerClient();
  const { error } = await supabase
    .from("user_preferences")
    .update({ sharing_mode: parsed.data })
    .eq("user_id", user.id);
  if (error) return { ok: false, error: dbError(error.code) };
  refresh();
  return { ok: true };
}

// --- Ziele -----------------------------------------------------------------------------

export async function createGoalAction(input: GoalInput): Promise<GrowthResult> {
  const user = await session();
  if (!user) return { ok: false, error: "notAllowed" };
  const parsed = goalSchema.safeParse(input);
  if (!parsed.success) return { ok: false, error: "invalidInput" };
  const supabase = await createSupabaseServerClient();
  const { data, error } = await supabase
    .from("personal_goals")
    .insert({ title: parsed.data.title, note: parsed.data.note || null, target_date: parsed.data.targetDate ?? null })
    .select("id")
    .single();
  if (error || !data) return { ok: false, error: dbError(error?.code) };
  const steps = parsed.data.steps.filter(Boolean).map((label, position) => ({ goal_id: data.id, label, position }));
  if (steps.length) {
    const { error: stepError } = await supabase.from("goal_steps").insert(steps);
    if (stepError) return { ok: false, error: dbError(stepError.code) };
  }
  refresh();
  return { ok: true, id: data.id };
}

const goalStatusSchema = z.object({ id: z.uuid(), status: z.enum(["active", "achieved", "paused"]) });

export async function setGoalStatusAction(input: z.input<typeof goalStatusSchema>): Promise<GrowthResult> {
  const user = await session();
  const parsed = goalStatusSchema.safeParse(input);
  if (!user || !parsed.success) return { ok: false, error: "notAllowed" };
  const supabase = await createSupabaseServerClient();
  const { data, error } = await supabase
    .from("personal_goals")
    .update({ status: parsed.data.status })
    .eq("id", parsed.data.id)
    .select("id");
  if (error) return { ok: false, error: dbError(error.code) };
  if (!data?.length) return { ok: false, error: "notAllowed" };
  refresh();
  return { ok: true };
}

export async function deleteGoalAction(id: string): Promise<GrowthResult> {
  return deleteOwn("personal_goals", id);
}

const stepSchema = z.object({ id: z.uuid(), done: z.boolean() });

export async function toggleGoalStepAction(input: z.input<typeof stepSchema>): Promise<GrowthResult> {
  const user = await session();
  const parsed = stepSchema.safeParse(input);
  if (!user || !parsed.success) return { ok: false, error: "notAllowed" };
  const supabase = await createSupabaseServerClient();
  const { data, error } = await supabase
    .from("goal_steps")
    .update({ done_at: parsed.data.done ? new Date().toISOString() : null })
    .eq("id", parsed.data.id)
    .select("id");
  if (error) return { ok: false, error: dbError(error.code) };
  if (!data?.length) return { ok: false, error: "notAllowed" };
  refresh();
  return { ok: true };
}

// --- Stärken und Interessen -----------------------------------------------------------

export async function addTraitAction(input: z.input<typeof traitSchema>): Promise<GrowthResult> {
  const user = await session();
  if (!user) return { ok: false, error: "notAllowed" };
  const parsed = traitSchema.safeParse(input);
  if (!parsed.success) return { ok: false, error: "invalidInput" };
  const supabase = await createSupabaseServerClient();
  const { error } = await supabase.from("personal_traits").insert(parsed.data);
  // Doppelte Einträge (23505) sind kein Fehler für die Person.
  if (error && error.code !== "23505") return { ok: false, error: dbError(error.code) };
  refresh();
  return { ok: true };
}

export async function deleteTraitAction(id: string): Promise<GrowthResult> {
  return deleteOwn("personal_traits", id);
}

// --- gemeinsam ---------------------------------------------------------------------------

async function deleteOwn(
  table: "checkins" | "journal_entries" | "personal_goals" | "personal_traits",
  id: string,
): Promise<GrowthResult> {
  const user = await session();
  const entryId = idSchema.safeParse(id);
  if (!user || !entryId.success) return { ok: false, error: "notAllowed" };
  const supabase = await createSupabaseServerClient();
  const { data, error } = await supabase.from(table).delete().eq("id", entryId.data).select("id");
  if (error) return { ok: false, error: dbError(error.code) };
  if (!data?.length) return { ok: false, error: "notAllowed" };
  refresh();
  return { ok: true };
}

// --- Lehrkräfte ---------------------------------------------------------------------------

export type OpenSharedResult = { ok: true; entry: SharedEntry } | { ok: false; error: GrowthError };

/**
 * Geteilten Eintrag öffnen – nur auf ausdrücklichen Klick (kein Laden beim Vorabruf
 * von Links). Jeder Aufruf wird protokolliert und der Schüler:in angezeigt.
 */
export async function openSharedEntryAction(shareId: string): Promise<OpenSharedResult> {
  const user = await session();
  const id = idSchema.safeParse(shareId);
  if (!user || !id.success || !user.roles.includes("teacher")) return { ok: false, error: "notAllowed" };
  const entry = await openSharedEntry(id.data);
  if (!entry) return { ok: false, error: "notAllowed" };
  return { ok: true, entry };
}
