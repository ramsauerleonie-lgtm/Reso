"use server";

import { refresh } from "next/cache";
import { z } from "zod";
import { getCurrentUser } from "@/lib/auth/session";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { uuidSchema } from "@/lib/validation/school";
import { answerSchema, parseExercise, validateAnswer } from "./definitions";

export type LearnResult = { ok: true; savedAt?: string; status?: string } | { ok: false; error: string };

function errorKey(code: string | undefined) {
  if (code === "42501") return "notAllowed";
  if (code === "22023") return "invalidInput";
  if (code === "RS451") return "demoReadOnly";
  return "generic";
}

const progressSchema = z.object({
  contentId: uuidSchema,
  positionSeconds: z.number().int().min(0).max(86400),
  completed: z.boolean(),
});

/** Lernfortschritt speichern (Position in Medien, Abschluss). Nur mit Lernzugang (DB-Prüfung). */
export async function recordProgressAction(input: z.input<typeof progressSchema>): Promise<LearnResult> {
  const user = await getCurrentUser();
  if (!user) return { ok: false, error: "notAllowed" };
  const parsed = progressSchema.safeParse(input);
  if (!parsed.success) return { ok: false, error: "invalidInput" };
  const supabase = await createSupabaseServerClient();
  const { data, error } = await supabase.rpc("record_progress", {
    p_content: parsed.data.contentId,
    p_position_seconds: parsed.data.positionSeconds,
    p_completed: parsed.data.completed,
  });
  if (error) return { ok: false, error: errorKey(error.code) };
  if (parsed.data.completed) refresh();
  return { ok: true, status: (data as { status?: string } | null)?.status };
}

/** Abschluss zurücknehmen. */
export async function resetProgressAction(contentId: string): Promise<LearnResult> {
  const user = await getCurrentUser();
  const id = uuidSchema.safeParse(contentId);
  if (!user || !id.success) return { ok: false, error: "notAllowed" };
  const supabase = await createSupabaseServerClient();
  const { error } = await supabase.rpc("reset_progress", { p_content: id.data });
  if (error) return { ok: false, error: errorKey(error.code) };
  refresh();
  return { ok: true };
}

/** Übungsantwort speichern (automatisch). Antworten sind privat (nur Eigentümer:in). */
export async function saveExerciseAnswerAction(exerciseId: string, answer: unknown): Promise<LearnResult> {
  const user = await getCurrentUser();
  if (!user) return { ok: false, error: "notAllowed" };
  const id = uuidSchema.safeParse(exerciseId);
  const parsedAnswer = answerSchema.safeParse(answer);
  if (!id.success || !parsedAnswer.success) return { ok: false, error: "invalidInput" };

  const supabase = await createSupabaseServerClient();
  // Definition unter RLS laden – nur sichtbare Übungen; IDs sind sprachunabhängig.
  const { data: row } = await supabase
    .from("exercises")
    .select("id, type, position, exercise_translations(definition)")
    .eq("id", id.data)
    .maybeSingle();
  const exercise = row?.exercise_translations[0]
    ? parseExercise({
        id: row.id,
        type: row.type,
        position: row.position,
        definition: row.exercise_translations[0].definition,
      })
    : null;
  if (!exercise) return { ok: false, error: "notAllowed" };
  if (!validateAnswer(exercise, parsedAnswer.data)) return { ok: false, error: "invalidInput" };

  const { data, error } = await supabase.rpc("save_exercise_response", {
    p_exercise: id.data,
    p_answer: parsedAnswer.data,
  });
  if (error) return { ok: false, error: errorKey(error.code) };
  return { ok: true, savedAt: data ?? undefined };
}

const noteSchema = z.object({ moduleId: uuidSchema, body: z.string().max(5000) });

/** Persönliche Notiz zum Modul (privat). Leere Notiz wird gelöscht. */
export async function saveModuleNoteAction(input: z.input<typeof noteSchema>): Promise<LearnResult> {
  const user = await getCurrentUser();
  if (!user) return { ok: false, error: "notAllowed" };
  const parsed = noteSchema.safeParse(input);
  if (!parsed.success) return { ok: false, error: "tooLong" };
  const supabase = await createSupabaseServerClient();
  const body = parsed.data.body.trim();
  const { error } = body
    ? await supabase
        .from("module_notes")
        .upsert({ user_id: user.id, module_id: parsed.data.moduleId, body }, { onConflict: "user_id,module_id" })
    : await supabase.from("module_notes").delete().eq("module_id", parsed.data.moduleId);
  if (error) return { ok: false, error: errorKey(error.code) };
  return { ok: true, savedAt: new Date().toISOString() };
}

const bookmarkSchema = z.object({
  type: z.enum(["program", "module", "content"]),
  id: uuidSchema,
  saved: z.boolean(),
});

/** Merken / nicht mehr merken. */
export async function toggleBookmarkAction(input: z.input<typeof bookmarkSchema>): Promise<LearnResult> {
  const user = await getCurrentUser();
  if (!user) return { ok: false, error: "notAllowed" };
  const parsed = bookmarkSchema.safeParse(input);
  if (!parsed.success) return { ok: false, error: "invalidInput" };
  const supabase = await createSupabaseServerClient();
  const { type, id, saved } = parsed.data;
  const { error } = saved
    ? await supabase
        .from("bookmarks")
        .upsert({ user_id: user.id, target_type: type, target_id: id }, { ignoreDuplicates: true })
    : await supabase.from("bookmarks").delete().eq("target_type", type).eq("target_id", id);
  if (error) return { ok: false, error: errorKey(error.code) };
  refresh();
  return { ok: true };
}
