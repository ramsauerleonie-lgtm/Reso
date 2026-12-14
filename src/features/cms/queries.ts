import "server-only";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import type { ExerciseType } from "@/features/programs/definitions";
import type { CmsContentKind, CmsLocale, CmsStatus, MediaKind } from "./schemas";

/** CMS-Lesezugriffe. RLS: Inhaltsverwaltung (`content.manage`) sieht auch Entwürfe und Archiv. */

type Tr = { locale: string; title: string };
function titleOf(rows: Tr[] | null | undefined, locale: string) {
  return rows?.find((r) => r.locale === locale)?.title ?? rows?.[0]?.title ?? null;
}

export type CmsProgramRow = {
  id: string;
  slug: string;
  title: string | null;
  status: CmsStatus;
  scene: string;
  modules: number;
  updatedAt: string;
};

export async function getCmsPrograms(locale: string): Promise<CmsProgramRow[]> {
  const supabase = await createSupabaseServerClient();
  const { data } = await supabase
    .from("programs")
    .select("id, slug, status, scene, updated_at, sort_order, program_translations(locale, title), modules(count)")
    .order("sort_order");
  return (data ?? []).map((p) => ({
    id: p.id,
    slug: p.slug,
    title: titleOf(p.program_translations, locale),
    status: p.status as CmsStatus,
    scene: p.scene,
    modules: (p.modules as unknown as { count: number }[])?.[0]?.count ?? 0,
    updatedAt: p.updated_at,
  }));
}

export type ProgramTranslationRow = {
  locale: CmsLocale;
  title: string;
  description: string | null;
  audience_label: string | null;
};
export type CmsModuleRow = {
  id: string;
  position: number;
  status: CmsStatus;
  isPlaceholder: boolean;
  title: string | null;
  contents: number;
};

export async function getCmsProgram(id: string, locale: string) {
  const supabase = await createSupabaseServerClient();
  const { data } = await supabase
    .from("programs")
    .select(
      "id, slug, scene, audience, content_locale, unlock_mode, status, cover_asset_id, updated_at, program_translations(locale, title, description, audience_label), modules(id, position, status, is_placeholder, module_translations(locale, title), module_contents(count))",
    )
    .eq("id", id)
    .maybeSingle();
  if (!data) return null;
  const modules: CmsModuleRow[] = (data.modules ?? [])
    .map((m) => ({
      id: m.id,
      position: m.position,
      status: m.status as CmsStatus,
      isPlaceholder: m.is_placeholder,
      title: titleOf(m.module_translations, locale),
      contents: (m.module_contents as unknown as { count: number }[])?.[0]?.count ?? 0,
    }))
    .sort((a, b) => a.position - b.position);
  return {
    id: data.id,
    slug: data.slug,
    scene: data.scene,
    audience: data.audience,
    contentLocale: data.content_locale as CmsLocale,
    unlockMode: data.unlock_mode,
    status: data.status as CmsStatus,
    coverId: data.cover_asset_id,
    updatedAt: data.updated_at,
    title: titleOf(data.program_translations, locale),
    translations: (data.program_translations ?? []) as ProgramTranslationRow[],
    modules,
  };
}
export type CmsProgram = NonNullable<Awaited<ReturnType<typeof getCmsProgram>>>;

export type CmsContentRow = {
  id: string;
  position: number;
  kind: CmsContentKind;
  audience: string;
  status: CmsStatus;
  title: string | null;
  hasMedia: boolean;
};

export async function getCmsModule(id: string, locale: string) {
  const supabase = await createSupabaseServerClient();
  const { data } = await supabase
    .from("modules")
    .select(
      "id, program_id, position, status, unlock_after_days, is_placeholder, module_translations(locale, title, description, intro, learning_goals, reflection_questions), programs(id, slug, program_translations(locale, title)), module_contents(id, position, kind, audience, status, media_asset_id, content_translations(locale, title))",
    )
    .eq("id", id)
    .maybeSingle();
  if (!data || !data.programs) return null;
  return {
    id: data.id,
    programId: data.program_id,
    programSlug: data.programs.slug,
    programTitle: titleOf(data.programs.program_translations, locale),
    position: data.position,
    status: data.status as CmsStatus,
    unlockAfterDays: data.unlock_after_days,
    isPlaceholder: data.is_placeholder,
    title: titleOf(data.module_translations, locale),
    translations: data.module_translations as {
      locale: CmsLocale;
      title: string;
      description: string | null;
      intro: string | null;
      learning_goals: string[];
      reflection_questions: string[];
    }[],
    contents: (data.module_contents ?? [])
      .map((c) => ({
        id: c.id,
        position: c.position,
        kind: c.kind as CmsContentKind,
        audience: c.audience,
        status: c.status as CmsStatus,
        title: titleOf(c.content_translations, locale),
        hasMedia: Boolean(c.media_asset_id),
      }))
      .sort((a, b) => a.position - b.position) as CmsContentRow[],
  };
}
export type CmsModule = NonNullable<Awaited<ReturnType<typeof getCmsModule>>>;

export type CmsExercise = {
  id: string;
  position: number;
  type: ExerciseType;
  translations: { locale: CmsLocale; definition: Record<string, unknown> }[];
};

export async function getCmsContent(id: string, locale: string) {
  const supabase = await createSupabaseServerClient();
  const { data } = await supabase
    .from("module_contents")
    .select(
      "id, module_id, position, kind, audience, status, media_asset_id, captions_asset_id, duration_seconds, is_required, updated_at, content_translations(locale, title, body, learning_goals), exercises(id, position, type, exercise_translations(locale, definition)), modules(id, position, program_id, module_translations(locale, title), programs(slug, program_translations(locale, title)))",
    )
    .eq("id", id)
    .maybeSingle();
  if (!data || !data.modules || !data.modules.programs) return null;
  return {
    id: data.id,
    moduleId: data.module_id,
    modulePosition: data.modules.position,
    moduleTitle: titleOf(data.modules.module_translations, locale),
    programId: data.modules.program_id,
    programSlug: data.modules.programs.slug,
    programTitle: titleOf(data.modules.programs.program_translations, locale),
    kind: data.kind as CmsContentKind,
    audience: data.audience as "learner" | "teacher" | "parent",
    status: data.status as CmsStatus,
    mediaId: data.media_asset_id,
    captionsId: data.captions_asset_id,
    durationSeconds: data.duration_seconds,
    isRequired: data.is_required,
    title: titleOf(data.content_translations, locale),
    translations: data.content_translations as {
      locale: CmsLocale;
      title: string;
      body: string | null;
      learning_goals: string[];
    }[],
    exercises: (data.exercises ?? [])
      .map((e) => ({
        id: e.id,
        position: e.position,
        type: e.type as ExerciseType,
        translations: e.exercise_translations as CmsExercise["translations"],
      }))
      .sort((a, b) => a.position - b.position),
  };
}
export type CmsContent = NonNullable<Awaited<ReturnType<typeof getCmsContent>>>;

export type MediaAsset = {
  id: string;
  kind: MediaKind;
  title: string | null;
  originalName: string | null;
  mimeType: string;
  sizeBytes: number | null;
  locale: string | null;
  status: "pending" | "ready";
  createdAt: string;
};

export async function getMediaLibrary(kind?: MediaKind | null): Promise<MediaAsset[]> {
  const supabase = await createSupabaseServerClient();
  let query = supabase
    .from("media_assets")
    .select("id, kind, title, original_name, mime_type, size_bytes, locale, status, created_at")
    .order("created_at", { ascending: false })
    .limit(500);
  if (kind) query = query.eq("kind", kind);
  const { data } = await query;
  return (data ?? []).map((a) => ({
    id: a.id,
    kind: a.kind as MediaKind,
    title: a.title,
    originalName: a.original_name,
    mimeType: a.mime_type,
    sizeBytes: a.size_bytes,
    locale: a.locale,
    status: a.status as "pending" | "ready",
    createdAt: a.created_at,
  }));
}

export type VersionRow = { id: string; action: string; createdAt: string; author: string | null };

export async function getVersions(type: "program" | "module" | "content" | "exercise", id: string) {
  const supabase = await createSupabaseServerClient();
  const { data } = await supabase
    .from("content_versions")
    .select("id, action, created_at, created_by")
    .eq("entity_type", type)
    .eq("entity_id", id)
    .order("created_at", { ascending: false })
    .limit(50);
  const authorIds = Array.from(new Set((data ?? []).map((v) => v.created_by).filter(Boolean))) as string[];
  const { data: people } = authorIds.length
    ? await supabase.from("profiles").select("id, display_name").in("id", authorIds)
    : { data: [] as { id: string; display_name: string | null }[] };
  return (data ?? []).map((v) => ({
    id: v.id,
    action: v.action,
    createdAt: v.created_at,
    author: people?.find((p) => p.id === v.created_by)?.display_name ?? null,
  })) as VersionRow[];
}

export async function getImpulses() {
  const supabase = await createSupabaseServerClient();
  const { data } = await supabase
    .from("family_impulses")
    .select("id, locale, title, body, status, active_from, active_until, updated_at")
    .order("updated_at", { ascending: false });
  return (data ?? []).map((i) => ({
    id: i.id,
    locale: i.locale as CmsLocale,
    title: i.title,
    body: i.body,
    status: i.status as "draft" | "published",
    activeFrom: i.active_from,
    activeUntil: i.active_until,
    updatedAt: i.updated_at,
  }));
}
export type Impulse = Awaited<ReturnType<typeof getImpulses>>[number];

/** Eigene Berechtigungen (für Schaltflächen wie „Veröffentlichen“). */
export async function getMyPermissions() {
  const supabase = await createSupabaseServerClient();
  const { data } = await supabase.rpc("my_permissions");
  return new Set<string>(data ?? []);
}

/** Zugriff auf das CMS: `content.manage`; Veröffentlichen zusätzlich `content.publish`. */
export async function getCmsAccess() {
  const perms = await getMyPermissions();
  return { canEdit: perms.has("content.manage"), canPublish: perms.has("content.publish") };
}
