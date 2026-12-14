"use server";

import { refresh } from "next/cache";
import { z } from "zod";
import { getCurrentUser } from "@/lib/auth/session";
import { createSupabaseAdminClient } from "@/lib/supabase/admin";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import {
  contentSchema,
  deleteSchema,
  exerciseSchema,
  impulseSchema,
  mediaKindFor,
  moduleSchema,
  programSchema,
  reorderSchema,
  statusSchema,
  uploadSchema,
  type ContentInput,
  type ExerciseInput,
  type ImpulseInput,
  type ModuleInput,
  type ProgramInput,
} from "./schemas";

/**
 * CMS – Schreibwege. Jede Aktion: Sitzung + Zod, dann eine geprüfte Datenbankfunktion
 * (`content.manage`, Veröffentlichen zusätzlich `content.publish`, Versionen, Audit).
 */

export type CmsError = "notAllowed" | "invalidInput" | "inUse" | "slugTaken" | "limitReached" | "notFound" | "generic";
export type CmsResult<T = undefined> = { ok: true; data?: T } | { ok: false; error: CmsError };

const MEDIA_BUCKET = "program-media";

function dbError(error: { code?: string } | null): CmsError {
  switch (error?.code) {
    case "42501":
      return "notAllowed";
    case "RS424":
      return "inUse";
    case "RS410":
      return "slugTaken";
    case "RS429":
      return "limitReached";
    case "P0002":
      return "notFound";
    case "22023":
    case "23514":
    case "23505":
      return "invalidInput";
    default:
      return "generic";
  }
}

async function call<T>(fn: string, args: Record<string, unknown>): Promise<CmsResult<T>> {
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

export async function saveProgramAction(input: ProgramInput): Promise<CmsResult<string>> {
  const v = programSchema.safeParse(input);
  if (!v.success) return { ok: false, error: "invalidInput" };
  return call<string>("cms_save_program", {
    p_id: v.data.id,
    p_slug: v.data.slug,
    p_scene: v.data.scene,
    p_audience: v.data.audience,
    p_content_locale: v.data.contentLocale,
    p_unlock_mode: v.data.unlockMode,
    p_cover: v.data.coverId,
    p_translations: v.data.translations,
  });
}

export async function saveModuleAction(input: ModuleInput): Promise<CmsResult<string>> {
  const v = moduleSchema.safeParse(input);
  if (!v.success) return { ok: false, error: "invalidInput" };
  return call<string>("cms_save_module", {
    p_id: v.data.id,
    p_program: v.data.programId,
    p_unlock_after_days: v.data.unlockAfterDays,
    p_is_placeholder: v.data.isPlaceholder,
    p_translations: v.data.translations,
  });
}

export async function duplicateModuleAction(moduleId: string): Promise<CmsResult<string>> {
  const v = z.uuid().safeParse(moduleId);
  if (!v.success) return { ok: false, error: "invalidInput" };
  return call<string>("cms_duplicate_module", { p_id: v.data });
}

export async function saveContentAction(input: ContentInput): Promise<CmsResult<string>> {
  const v = contentSchema.safeParse(input);
  if (!v.success) return { ok: false, error: "invalidInput" };
  return call<string>("cms_save_content", {
    p_id: v.data.id,
    p_module: v.data.moduleId,
    p_kind: v.data.kind,
    p_audience: v.data.audience,
    p_media: v.data.mediaId,
    p_captions: v.data.captionsId,
    p_duration: v.data.durationSeconds,
    p_is_required: v.data.isRequired,
    p_translations: v.data.translations,
  });
}

export async function saveExerciseAction(input: ExerciseInput): Promise<CmsResult<string>> {
  const v = exerciseSchema.safeParse(input);
  if (!v.success) return { ok: false, error: "invalidInput" };
  return call<string>("cms_save_exercise", {
    p_id: v.data.id,
    p_content: v.data.contentId,
    p_type: v.data.type,
    p_translations: v.data.translations,
  });
}

export async function reorderAction(input: z.input<typeof reorderSchema>): Promise<CmsResult> {
  const v = reorderSchema.safeParse(input);
  if (!v.success) return { ok: false, error: "invalidInput" };
  return call("cms_reorder", { p_kind: v.data.kind, p_parent: v.data.parentId, p_ids: v.data.ids });
}

export async function setStatusAction(input: z.input<typeof statusSchema>): Promise<CmsResult> {
  const v = statusSchema.safeParse(input);
  if (!v.success) return { ok: false, error: "invalidInput" };
  return call("cms_set_status", { p_entity: v.data.entity, p_id: v.data.id, p_status: v.data.status });
}

export async function deleteEntityAction(input: z.input<typeof deleteSchema>): Promise<CmsResult> {
  const v = deleteSchema.safeParse(input);
  if (!v.success) return { ok: false, error: "invalidInput" };
  return call("cms_delete", { p_entity: v.data.entity, p_id: v.data.id });
}

export async function restoreVersionAction(versionId: string): Promise<CmsResult> {
  const v = z.uuid().safeParse(versionId);
  if (!v.success) return { ok: false, error: "invalidInput" };
  return call("cms_restore_version", { p_version: v.data });
}

/**
 * Upload vorbereiten: Datenbank prüft Rechte/Typ/Größe und vergibt den Pfad, der Server
 * erzeugt eine kurz gültige Upload-URL. Die Datei geht direkt vom Browser in den privaten Speicher.
 */
export async function createUploadAction(
  input: z.input<typeof uploadSchema>,
): Promise<CmsResult<{ id: string; uploadUrl: string }>> {
  const v = uploadSchema.safeParse(input);
  if (!v.success) return { ok: false, error: "invalidInput" };
  const kind = mediaKindFor(v.data.mime, v.data.size);
  if (!kind) return { ok: false, error: "invalidInput" };
  const created = await call<{ id: string; path: string }>("cms_create_media", {
    p_kind: kind,
    p_mime: v.data.mime,
    p_size: v.data.size,
    p_name: v.data.name,
    p_title: v.data.title || null,
    p_locale: v.data.locale,
  });
  if (!created.ok || !created.data) return created.ok ? { ok: false, error: "generic" } : created;
  const { data, error } = await createSupabaseAdminClient()
    .storage.from(MEDIA_BUCKET)
    .createSignedUploadUrl(created.data.path);
  if (error || !data?.signedUrl) return { ok: false, error: "generic" };
  return { ok: true, data: { id: created.data.id, uploadUrl: data.signedUrl } };
}

/** Upload abschließen: Server prüft, dass die Datei wirklich im Speicher liegt. */
export async function finishUploadAction(assetId: string, durationSeconds: number | null): Promise<CmsResult> {
  const v = z.uuid().safeParse(assetId);
  const d = z.number().int().min(0).max(86400).nullable().safeParse(durationSeconds);
  if (!v.success || !d.success) return { ok: false, error: "invalidInput" };
  if (!(await getCurrentUser())) return { ok: false, error: "notAllowed" };
  const supabase = await createSupabaseServerClient();
  const { data: paths, error } = await supabase.rpc("cms_media_path", { p_id: v.data });
  const path = paths?.[0]?.storage_path;
  if (error || !path) return { ok: false, error: dbError(error) };
  const folder = path.slice(0, path.lastIndexOf("/"));
  const name = path.slice(path.lastIndexOf("/") + 1);
  const { data: found } = await createSupabaseAdminClient()
    .storage.from(MEDIA_BUCKET)
    .list(folder, { search: name, limit: 1 });
  if (!found?.some((f) => f.name === name)) return { ok: false, error: "notFound" };
  return call("cms_media_ready", { p_id: v.data, p_duration: d.data });
}

export async function updateMediaAction(
  assetId: string,
  title: string,
  locale: "de" | "en" | null,
): Promise<CmsResult> {
  const v = z
    .object({ id: z.uuid(), title: z.string().trim().max(120), locale: z.enum(["de", "en"]).nullable() })
    .safeParse({ id: assetId, title, locale });
  if (!v.success) return { ok: false, error: "invalidInput" };
  return call("cms_update_media", { p_id: v.data.id, p_title: v.data.title, p_locale: v.data.locale });
}

/** Ungenutzte Medien löschen (Datenbank prüft die Verwendung, dann wird die Datei entfernt). */
export async function deleteMediaAction(assetId: string): Promise<CmsResult> {
  const v = z.uuid().safeParse(assetId);
  if (!v.success) return { ok: false, error: "invalidInput" };
  const result = await call<string>("cms_delete_media", { p_id: v.data });
  if (result.ok && result.data) {
    await createSupabaseAdminClient().storage.from(MEDIA_BUCKET).remove([result.data]);
  }
  return result.ok ? { ok: true } : result;
}

export async function saveImpulseAction(input: ImpulseInput): Promise<CmsResult<string>> {
  const v = impulseSchema.safeParse(input);
  if (!v.success) return { ok: false, error: "invalidInput" };
  return call<string>("save_family_impulse", {
    p_id: v.data.id,
    p_locale: v.data.locale,
    p_title: v.data.title,
    p_body: v.data.body,
    p_status: v.data.status,
    p_active_from: v.data.activeFrom,
    p_active_until: v.data.activeUntil,
  });
}

export async function deleteImpulseAction(impulseId: string): Promise<CmsResult> {
  const v = z.uuid().safeParse(impulseId);
  if (!v.success) return { ok: false, error: "invalidInput" };
  return call("delete_family_impulse", { p_id: v.data });
}
