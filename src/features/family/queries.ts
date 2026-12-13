import "server-only";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { pickTranslation } from "@/features/programs/queries";
import type { ContentKind } from "@/features/programs/queries";

export type ChildProgram = {
  programId: string;
  slug: string;
  title: string | null;
  accessSince: string | null;
  modulesTotal: number;
  modulesCompleted: number;
};

export type ChildOverview = {
  linkId: string;
  childId: string;
  name: string;
  linkedAt: string;
  classes: { name: string; school: string }[];
  programs: ChildProgram[];
};

type RawProgram = {
  program_id: string;
  slug: string;
  title: string | null;
  access_since: string | null;
  modules_total: number;
  modules_completed: number;
};

function mapPrograms(rows: RawProgram[] | null | undefined): ChildProgram[] {
  return (rows ?? []).map((p) => ({
    programId: p.program_id,
    slug: p.slug,
    title: p.title,
    accessSince: p.access_since,
    modulesTotal: Number(p.modules_total) || 0,
    modulesCompleted: Number(p.modules_completed) || 0,
  }));
}

/** Verknüpfte Kinder mit Klasse, Schule und freigeschalteten Programmen (nur Lernstand). */
export async function getChildren(locale: string): Promise<ChildOverview[]> {
  const supabase = await createSupabaseServerClient();
  const { data, error } = await supabase.rpc("my_children", { p_locale: locale });
  if (error || !Array.isArray(data)) return [];
  return (
    data as {
      link_id: string;
      child_id: string;
      name: string;
      linked_at: string;
      classes: { name: string; school: string }[] | null;
      programs: RawProgram[] | null;
    }[]
  ).map((c) => ({
    linkId: c.link_id,
    childId: c.child_id,
    name: c.name,
    linkedAt: c.linked_at,
    classes: c.classes ?? [],
    programs: mapPrograms(c.programs),
  }));
}

export type CompletedModule = {
  programId: string;
  programTitle: string | null;
  position: number;
  title: string | null;
  isPlaceholder: boolean;
  completedOn: string;
};

export type ChildProgress = {
  from: string;
  to: string;
  programs: ChildProgram[];
  completedModules: CompletedModule[];
  weeks: { weekStart: string; completed: number }[];
};

/** Freigegebener Lernfortschritt (Programme, abgeschlossene Module, Lerneinheiten pro Woche). */
export async function getChildProgress(
  childId: string,
  range: { from?: string; to?: string },
  locale: string,
): Promise<ChildProgress | null> {
  const supabase = await createSupabaseServerClient();
  const { data, error } = await supabase.rpc("child_progress", {
    p_child: childId,
    p_from: range.from,
    p_to: range.to,
    p_locale: locale,
  });
  if (error || !data || typeof data !== "object") return null;
  const d = data as {
    from: string;
    to: string;
    programs: RawProgram[] | null;
    completed_modules:
      | {
          program_id: string;
          program_title: string | null;
          position: number;
          title: string | null;
          is_placeholder: boolean;
          completed_on: string;
        }[]
      | null;
    weeks: { week_start: string; completed: number }[] | null;
  };
  return {
    from: d.from,
    to: d.to,
    programs: mapPrograms(d.programs),
    completedModules: (d.completed_modules ?? []).map((m) => ({
      programId: m.program_id,
      programTitle: m.program_title,
      position: m.position,
      title: m.title,
      isPlaceholder: m.is_placeholder,
      completedOn: m.completed_on,
    })),
    weeks: (d.weeks ?? []).map((w) => ({ weekStart: w.week_start, completed: Number(w.completed) || 0 })),
  };
}

export type ParentMaterial = {
  contentId: string;
  programId: string;
  programTitle: string | null;
  modulePosition: number;
  moduleTitle: string | null;
  moduleIsPlaceholder: boolean;
  kind: ContentKind;
  title: string | null;
  hasMedia: boolean;
};

/** Eltern-Materialien der für das Kind freigeschalteten Module. */
export async function getParentMaterials(childId: string, locale: string): Promise<ParentMaterial[]> {
  const supabase = await createSupabaseServerClient();
  const { data, error } = await supabase.rpc("parent_materials", { p_child: childId, p_locale: locale });
  if (error) return [];
  return (data ?? []).map((m) => ({
    contentId: m.content_id,
    programId: m.program_id,
    programTitle: m.program_title,
    modulePosition: m.module_position,
    moduleTitle: m.module_title,
    moduleIsPlaceholder: m.module_is_placeholder,
    kind: m.kind as ContentKind,
    title: m.title,
    hasMedia: m.has_media,
  }));
}

/** Programmbeschreibungen (veröffentlichte Programme sind für Angemeldete lesbar). */
export async function getProgramDescriptions(programIds: string[], locale: string) {
  if (programIds.length === 0) return {} as Record<string, string | null>;
  const supabase = await createSupabaseServerClient();
  const { data } = await supabase
    .from("programs")
    .select("id, content_locale, program_translations(locale, title, description)")
    .in("id", programIds);
  const out: Record<string, string | null> = {};
  for (const p of data ?? []) {
    out[p.id] = pickTranslation(p.program_translations, locale, p.content_locale)?.description ?? null;
  }
  return out;
}

/** Einzelnes Eltern-Material (RLS: nur für Module, die für ein verknüpftes Kind verfügbar sind). */
export async function getParentMaterial(contentId: string, locale: string) {
  const supabase = await createSupabaseServerClient();
  const { data } = await supabase
    .from("module_contents")
    .select(
      "id, kind, audience, media_asset_id, captions_asset_id, duration_seconds, content_translations(locale, title, body, learning_goals), modules(position, is_placeholder, module_translations(locale, title), programs(id, slug, content_locale, program_translations(locale, title)))",
    )
    .eq("id", contentId)
    .eq("audience", "parent")
    .maybeSingle();
  if (!data || !data.modules || !data.modules.programs) return null;
  const program = data.modules.programs;
  const fallback = program.content_locale;
  const tr = pickTranslation(data.content_translations, locale, fallback);
  return {
    id: data.id,
    kind: data.kind as ContentKind,
    title: tr?.title ?? null,
    body: tr?.body ?? null,
    learningGoals: tr?.learning_goals ?? [],
    hasMedia: Boolean(data.media_asset_id),
    hasCaptions: Boolean(data.captions_asset_id),
    durationSeconds: data.duration_seconds,
    contentLocale: fallback,
    module: {
      position: data.modules.position,
      isPlaceholder: data.modules.is_placeholder,
      title: pickTranslation(data.modules.module_translations, locale, fallback)?.title ?? null,
    },
    program: {
      id: program.id,
      title: pickTranslation(program.program_translations, locale, fallback)?.title ?? null,
    },
  };
}

/** Aktueller „Impuls für den Familienalltag“ – null, solange keine Redaktion ihn gepflegt hat. */
export async function getFamilyImpulse(locale: string) {
  const supabase = await createSupabaseServerClient();
  const { data } = await supabase.rpc("current_family_impulse", { p_locale: locale });
  const row = data?.[0];
  return row ? { id: row.id, title: row.title, body: row.body } : null;
}

/** Transparenz für Kinder: welche Elternkonten verbunden sind. */
export async function getMyParentViewers() {
  const supabase = await createSupabaseServerClient();
  const { data } = await supabase.rpc("my_parent_viewers");
  return (data ?? []).map((r) => ({ linkId: r.link_id, name: r.name, linkedOn: r.linked_on }));
}
