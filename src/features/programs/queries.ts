import "server-only";
import type { SceneKey } from "@/components/illustrations/scenes";
import type { ModuleStatus } from "@/components/learning/module-card";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { parseAnswer, parseExercise, type Answer, type Exercise } from "./definitions";

export type Locale = "de" | "en";
export type ContentKind = "text" | "video" | "audio" | "workbook" | "pdf" | "exercise" | "group_task" | "closing";
export type ProgramAudience = "school" | "youth" | "adults" | "all";

/** Übersetzung wählen: gewünschte Sprache, sonst Sprache des Programms, sonst irgendeine. */
export function pickTranslation<T extends { locale: string }>(
  rows: T[] | null | undefined,
  locale: string,
  fallback: string,
) {
  if (!rows?.length) return null;
  return rows.find((r) => r.locale === locale) ?? rows.find((r) => r.locale === fallback) ?? rows[0];
}

export type ProgramSummary = {
  id: string;
  slug: string;
  scene: SceneKey;
  audience: ProgramAudience;
  contentLocale: Locale;
  title: string;
  description: string | null;
  audienceLabel: string | null;
  /** Lernzugang (Klasse oder eigene Lizenz) */
  mine: { since: string; className: string | null; total: number; completed: number } | null;
};

const PROGRAM_SELECT =
  "id, slug, scene, audience, content_locale, sort_order, program_translations(locale, title, description, audience_label)";

type ProgramRow = {
  id: string;
  slug: string;
  scene: string;
  audience: string;
  content_locale: string;
  program_translations: { locale: string; title: string; description: string | null; audience_label: string | null }[];
};

function toSummary(row: ProgramRow, locale: string, mine: ProgramSummary["mine"]): ProgramSummary {
  const tr = pickTranslation(row.program_translations, locale, row.content_locale);
  return {
    id: row.id,
    slug: row.slug,
    scene: row.scene as SceneKey,
    audience: row.audience as ProgramAudience,
    contentLocale: row.content_locale as Locale,
    title: tr?.title ?? row.slug,
    description: tr?.description ?? null,
    audienceLabel: tr?.audience_label ?? null,
    mine,
  };
}

async function myProgramMap() {
  const supabase = await createSupabaseServerClient();
  const { data } = await supabase.rpc("my_programs");
  return new Map(
    (data ?? []).map((p) => [
      p.program_id,
      { since: p.access_since, className: p.class_name, total: p.modules_total, completed: p.modules_completed },
    ]),
  );
}

/** Alle veröffentlichten Programme (RLS) mit Lernzugang der Person. */
export async function getPrograms(locale: string): Promise<ProgramSummary[]> {
  const supabase = await createSupabaseServerClient();
  const [{ data }, mine] = await Promise.all([
    supabase.from("programs").select(PROGRAM_SELECT).eq("status", "published").order("sort_order"),
    myProgramMap(),
  ]);
  return (data ?? []).map((row) => toSummary(row, locale, mine.get(row.id) ?? null));
}

export type ModuleSummary = {
  id: string;
  position: number;
  title: string | null;
  description: string | null;
  isPlaceholder: boolean;
  state: ModuleStatus;
  availableFrom: string | null;
  media: { video: boolean; audio: boolean; workbook: boolean };
  requiredTotal: number;
  requiredDone: number;
};

export async function getProgram(slug: string, locale: string) {
  const supabase = await createSupabaseServerClient();
  const { data: row } = await supabase.from("programs").select(PROGRAM_SELECT).eq("slug", slug).maybeSingle();
  if (!row) return null;
  const [mine, { data: modules }] = await Promise.all([
    myProgramMap(),
    supabase.rpc("program_modules", { p_program: row.id }),
  ]);
  const moduleIds = (modules ?? []).map((m) => m.module_id);
  const { data: translations } = moduleIds.length
    ? await supabase
        .from("module_translations")
        .select("module_id, locale, title, description")
        .in("module_id", moduleIds)
    : { data: [] };
  const program = toSummary(row, locale, mine.get(row.id) ?? null);
  const list: ModuleSummary[] = (modules ?? []).map((m) => {
    const tr = pickTranslation(
      (translations ?? []).filter((t) => t.module_id === m.module_id),
      locale,
      program.contentLocale,
    );
    return {
      id: m.module_id,
      position: m.position,
      title: m.is_placeholder ? null : (tr?.title ?? null),
      description: m.is_placeholder ? null : (tr?.description ?? null),
      isPlaceholder: m.is_placeholder,
      state: m.state as ModuleStatus,
      availableFrom: m.available_from,
      media: { video: m.has_video, audio: m.has_audio, workbook: m.has_workbook },
      requiredTotal: m.required_total,
      requiredDone: m.required_done,
    };
  });
  return { program, modules: list };
}

/** Aktuelles Modul: erstes verfügbares, nicht abgeschlossenes Modul. */
export function currentModule(modules: ModuleSummary[]) {
  return modules.find((m) => m.state === "started") ?? modules.find((m) => m.state === "available") ?? null;
}

export type ContentSummary = {
  id: string;
  position: number;
  kind: ContentKind;
  audience: "learner" | "teacher" | "parent";
  title: string;
  durationSeconds: number | null;
  isRequired: boolean;
  hasMedia: boolean;
  status: "not_started" | "started" | "completed";
  positionSeconds: number;
};

export async function getModule(slug: string, position: number, locale: string) {
  const data = await getProgram(slug, locale);
  if (!data) return null;
  const summary = data.modules.find((m) => m.position === position);
  if (!summary) return null;
  const supabase = await createSupabaseServerClient();
  const [{ data: tr }, { data: contents }, { data: note }] = await Promise.all([
    supabase
      .from("module_translations")
      .select("locale, title, description, intro, learning_goals, reflection_questions")
      .eq("module_id", summary.id),
    supabase
      .from("module_contents")
      .select(
        "id, position, kind, audience, duration_seconds, is_required, media_asset_id, content_translations(locale, title)",
      )
      .eq("module_id", summary.id)
      .order("position"),
    supabase.from("module_notes").select("body, updated_at").eq("module_id", summary.id).maybeSingle(),
  ]);
  const ids = (contents ?? []).map((c) => c.id);
  const { data: progress } = ids.length
    ? await supabase.from("user_progress").select("content_id, status, position_seconds").in("content_id", ids)
    : { data: [] };
  const byId = new Map((progress ?? []).map((p) => [p.content_id, p]));
  const translation = pickTranslation(tr, locale, data.program.contentLocale);
  const list: ContentSummary[] = (contents ?? []).map((c) => {
    const p = byId.get(c.id);
    return {
      id: c.id,
      position: c.position,
      kind: c.kind as ContentKind,
      audience: c.audience as ContentSummary["audience"],
      title: pickTranslation(c.content_translations, locale, data.program.contentLocale)?.title ?? "",
      durationSeconds: c.duration_seconds,
      isRequired: c.is_required,
      hasMedia: c.media_asset_id !== null,
      status: (p?.status as ContentSummary["status"]) ?? "not_started",
      positionSeconds: p?.position_seconds ?? 0,
    };
  });
  return {
    program: data.program,
    modules: data.modules,
    module: {
      ...summary,
      intro: summary.isPlaceholder ? null : (translation?.intro ?? null),
      learningGoals: summary.isPlaceholder ? [] : (translation?.learning_goals ?? []),
      reflectionQuestions: summary.isPlaceholder ? [] : (translation?.reflection_questions ?? []),
    },
    contents: list,
    note: note?.body ?? "",
  };
}

/** Nächster Schritt im Modul: erster nicht abgeschlossener Pflichtinhalt für Lernende. */
export function nextContent(contents: ContentSummary[]) {
  const learner = contents.filter((c) => c.audience === "learner");
  return (
    learner.find((c) => c.isRequired && c.status !== "completed") ??
    learner.find((c) => c.status !== "completed") ??
    null
  );
}

export async function getContent(slug: string, position: number, contentId: string, locale: string) {
  const mod = await getModule(slug, position, locale);
  if (!mod) return null;
  const summary = mod.contents.find((c) => c.id === contentId);
  if (!summary) return null;
  const supabase = await createSupabaseServerClient();
  const [{ data: tr }, { data: exerciseRows }, { data: captions }] = await Promise.all([
    supabase.from("content_translations").select("locale, title, body, learning_goals").eq("content_id", contentId),
    supabase
      .from("exercises")
      .select("id, type, position, exercise_translations(locale, definition)")
      .eq("content_id", contentId)
      .order("position"),
    supabase.from("module_contents").select("captions_asset_id").eq("id", contentId).maybeSingle(),
  ]);
  const exerciseIds = (exerciseRows ?? []).map((e) => e.id);
  const { data: responses } = exerciseIds.length
    ? await supabase.from("exercise_responses").select("exercise_id, answer").in("exercise_id", exerciseIds)
    : { data: [] };
  const exercises = (exerciseRows ?? []).flatMap((e) => {
    const def = pickTranslation(e.exercise_translations, locale, mod.program.contentLocale);
    const parsed = def
      ? parseExercise({ id: e.id, type: e.type, position: e.position, definition: def.definition })
      : null;
    return parsed ? [parsed] : [];
  });
  const answers: Record<string, Answer> = {};
  for (const r of responses ?? []) {
    const a = parseAnswer(r.answer);
    if (a) answers[r.exercise_id] = a;
  }
  const translation = pickTranslation(tr, locale, mod.program.contentLocale);
  return {
    ...mod,
    content: {
      ...summary,
      body: translation?.body ?? null,
      learningGoals: translation?.learning_goals ?? [],
      hasCaptions: Boolean(captions?.captions_asset_id),
    },
    exercises: exercises as Exercise[],
    answers,
  };
}

export type SavedItem = { type: "program" | "module" | "content"; id: string };

export async function getBookmarks(): Promise<SavedItem[]> {
  const supabase = await createSupabaseServerClient();
  const { data } = await supabase
    .from("bookmarks")
    .select("target_type, target_id")
    .order("created_at", { ascending: false });
  return (data ?? []).map((b) => ({ type: b.target_type as SavedItem["type"], id: b.target_id }));
}

export async function isBookmarked(type: SavedItem["type"], id: string) {
  const supabase = await createSupabaseServerClient();
  const { count } = await supabase
    .from("bookmarks")
    .select("target_id", { count: "exact", head: true })
    .eq("target_type", type)
    .eq("target_id", id);
  return (count ?? 0) > 0;
}

export type SavedEntry = { type: SavedItem["type"]; id: string; title: string; subtitle: string; href: string };

/** Merkliste auflösen; nicht (mehr) zugängliche Einträge fallen per RLS heraus. */
export async function getSavedEntries(locale: string): Promise<SavedEntry[]> {
  const items = await getBookmarks();
  if (items.length === 0) return [];
  const supabase = await createSupabaseServerClient();
  const ids = (type: SavedItem["type"]) => items.filter((i) => i.type === type).map((i) => i.id);
  const [programs, { data: modules }, { data: contents }] = await Promise.all([
    getPrograms(locale),
    ids("module").length
      ? supabase
          .from("modules")
          .select(
            "id, position, is_placeholder, module_translations(locale, title), programs(slug, content_locale, program_translations(locale, title))",
          )
          .in("id", ids("module"))
      : Promise.resolve({ data: [] as never[] }),
    ids("content").length
      ? supabase
          .from("module_contents")
          .select(
            "id, kind, content_translations(locale, title), modules(position, programs(slug, content_locale, program_translations(locale, title)))",
          )
          .in("id", ids("content"))
      : Promise.resolve({ data: [] as never[] }),
  ]);
  const entries = new Map<string, SavedEntry>();
  for (const p of programs) {
    entries.set(`program:${p.id}`, {
      type: "program",
      id: p.id,
      title: p.title,
      subtitle: "",
      href: `/programs/${p.slug}`,
    });
  }
  for (const m of modules ?? []) {
    if (!m.programs) continue;
    const programTitle =
      pickTranslation(m.programs.program_translations, locale, m.programs.content_locale)?.title ?? "";
    entries.set(`module:${m.id}`, {
      type: "module",
      id: m.id,
      title: m.is_placeholder
        ? ""
        : (pickTranslation(m.module_translations, locale, m.programs.content_locale)?.title ?? ""),
      subtitle: programTitle,
      href: `/programs/${m.programs.slug}/modules/${m.position}`,
    });
  }
  for (const c of contents ?? []) {
    const prog = c.modules?.programs;
    if (!c.modules || !prog) continue;
    entries.set(`content:${c.id}`, {
      type: "content",
      id: c.id,
      title: pickTranslation(c.content_translations, locale, prog.content_locale)?.title ?? "",
      subtitle: pickTranslation(prog.program_translations, locale, prog.content_locale)?.title ?? "",
      href: `/programs/${prog.slug}/modules/${c.modules.position}/${c.id}`,
    });
  }
  return items.flatMap((i) => {
    const e = entries.get(`${i.type}:${i.id}`);
    return e ? [e] : [];
  });
}

export type LearningStats = {
  goal: number;
  weekCompleted: number;
  prevWeekCompleted: number;
  weekPercent: number;
  prevWeekPercent: number;
  streakDays: number;
  weekDays: boolean[];
  last7Days: { date: string; completed: number }[];
  contentsCompleted: number;
  exercisesCompleted: number;
  modulesCompleted: number;
};

/** Lernstatistik ausschließlich aus Lernaktivität (keine Stimmungs- oder Check-in-Werte). */
export async function getLearningStats(timeZone = "Europe/Berlin"): Promise<LearningStats | null> {
  const supabase = await createSupabaseServerClient();
  const { data, error } = await supabase.rpc("my_learning_stats", { p_tz: timeZone });
  if (error || !data) return null;
  const d = data as Record<string, unknown>;
  const num = (k: string) => Number(d[k] ?? 0);
  return {
    goal: num("goal"),
    weekCompleted: num("week_completed"),
    prevWeekCompleted: num("prev_week_completed"),
    weekPercent: num("week_percent"),
    prevWeekPercent: num("prev_week_percent"),
    streakDays: num("streak_days"),
    weekDays: (d.week_days as boolean[] | null) ?? [],
    last7Days: (d.last_7_days as { date: string; completed: number }[] | null) ?? [],
    contentsCompleted: num("contents_completed"),
    exercisesCompleted: num("exercises_completed"),
    modulesCompleted: num("modules_completed"),
  };
}
