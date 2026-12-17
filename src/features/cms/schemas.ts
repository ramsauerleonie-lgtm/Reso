import { z } from "zod";
import { EXERCISE_TYPES, definitionSchemas, type ExerciseType } from "@/features/programs/definitions";

/** CMS – Eingabeprüfung (Server Actions und Formulare). */

export const LOCALES = ["de", "en"] as const;
export type CmsLocale = (typeof LOCALES)[number];
export const SCENES = ["mountains", "london", "beach", "teal"] as const;
export const PROGRAM_AUDIENCES = ["school", "youth", "adults", "all"] as const;
export const UNLOCK_MODES = ["monthly", "all", "manual"] as const;
export const CONTENT_KINDS = [
  "text",
  "video",
  "audio",
  "workbook",
  "pdf",
  "exercise",
  "group_task",
  "closing",
] as const;
export type CmsContentKind = (typeof CONTENT_KINDS)[number];
export const CONTENT_AUDIENCES = ["learner", "teacher", "parent"] as const;
export const STATUSES = ["draft", "published", "archived"] as const;
export type CmsStatus = (typeof STATUSES)[number];
export const MEDIA_KINDS = ["video", "audio", "pdf", "image", "captions"] as const;
export type MediaKind = (typeof MEDIA_KINDS)[number];

/** Gleiche Grenzen wie `private.media_limits` in der Datenbank. */
export const MEDIA_LIMITS: Record<MediaKind, { maxBytes: number; mimes: readonly string[] }> = {
  video: { maxBytes: 2 * 1024 ** 3, mimes: ["video/mp4", "video/webm"] },
  audio: { maxBytes: 500 * 1024 ** 2, mimes: ["audio/mpeg", "audio/mp4", "audio/aac", "audio/ogg"] },
  pdf: { maxBytes: 100 * 1024 ** 2, mimes: ["application/pdf"] },
  image: { maxBytes: 10 * 1024 ** 2, mimes: ["image/jpeg", "image/png", "image/webp"] },
  captions: { maxBytes: 1024 ** 2, mimes: ["text/vtt"] },
};

/** Welche Medienart passt zu welchem Inhaltstyp. */
export const MEDIA_FOR_KIND: Partial<Record<CmsContentKind, MediaKind>> = {
  video: "video",
  audio: "audio",
  pdf: "pdf",
  workbook: "pdf",
};
export const EXERCISE_KINDS: readonly CmsContentKind[] = ["exercise", "workbook"];

/** Medienart zu einer Datei (MIME); null = nicht erlaubt. */
export function mediaKindFor(mime: string, size: number): MediaKind | null {
  const kind = MEDIA_KINDS.find((k) => MEDIA_LIMITS[k].mimes.includes(mime));
  if (!kind || size <= 0 || size > MEDIA_LIMITS[kind].maxBytes) return null;
  return kind;
}

/** Textdateien (.vtt) melden oft keinen MIME-Typ – anhand der Endung ergänzen. */
export function guessMime(file: { name: string; type: string }) {
  if (file.type) return file.type;
  return /\.vtt$/i.test(file.name) ? "text/vtt" : "";
}

const id = z.guid();
const trimmed = (max: number) => z.string().trim().max(max);
const lines = (maxItems: number, maxLen: number) =>
  z
    .array(z.string().trim().max(maxLen))
    .max(maxItems)
    .transform((a) => a.filter(Boolean));

function oneOrTwoLocales<T extends z.ZodType<{ locale: CmsLocale }>>(item: T) {
  return z
    .array(item)
    .min(1)
    .max(2)
    .refine((items) => new Set(items.map((i) => i.locale)).size === items.length, { message: "duplicateLocale" });
}

export const programTranslation = z.object({
  locale: z.enum(LOCALES),
  title: trimmed(120).min(1),
  description: trimmed(4000),
  audience_label: trimmed(80),
});
export const programSchema = z.object({
  id: id.nullable(),
  slug: z
    .string()
    .trim()
    .max(60)
    .regex(/^[a-z0-9]+(-[a-z0-9]+)*$/),
  scene: z.enum(SCENES),
  audience: z.enum(PROGRAM_AUDIENCES),
  contentLocale: z.enum(LOCALES),
  unlockMode: z.enum(UNLOCK_MODES),
  coverId: id.nullable(),
  translations: oneOrTwoLocales(programTranslation),
});
export type ProgramInput = z.input<typeof programSchema>;

export const moduleTranslation = z.object({
  locale: z.enum(LOCALES),
  title: trimmed(120).min(1),
  description: trimmed(2000),
  intro: trimmed(8000),
  learning_goals: lines(12, 300),
  reflection_questions: lines(12, 500),
});
export const moduleSchema = z.object({
  id: id.nullable(),
  programId: id,
  unlockAfterDays: z.number().int().min(0).max(3650).nullable(),
  isPlaceholder: z.boolean(),
  translations: oneOrTwoLocales(moduleTranslation),
});
export type ModuleInput = z.input<typeof moduleSchema>;

export const contentTranslation = z.object({
  locale: z.enum(LOCALES),
  title: trimmed(160).min(1),
  body: z.string().max(20000),
  learning_goals: lines(12, 300),
});
export const contentSchema = z
  .object({
    id: id.nullable(),
    moduleId: id,
    kind: z.enum(CONTENT_KINDS),
    audience: z.enum(CONTENT_AUDIENCES),
    mediaId: id.nullable(),
    captionsId: id.nullable(),
    durationSeconds: z.number().int().min(0).max(86400).nullable(),
    isRequired: z.boolean(),
    translations: oneOrTwoLocales(contentTranslation),
  })
  .refine((c) => !c.mediaId || Boolean(MEDIA_FOR_KIND[c.kind]), { message: "mediaNotAllowed", path: ["mediaId"] })
  .refine((c) => !c.captionsId || c.kind === "video", { message: "mediaNotAllowed", path: ["captionsId"] });
export type ContentInput = z.input<typeof contentSchema>;

export const exerciseSchema = z
  .object({
    id: id.nullable(),
    contentId: id,
    type: z.enum(EXERCISE_TYPES),
    translations: z
      .array(z.object({ locale: z.enum(LOCALES), definition: z.unknown() }))
      .min(1)
      .max(2),
  })
  .superRefine((value, ctx) => {
    const seen = new Set<string>();
    value.translations.forEach((t, i) => {
      if (seen.has(t.locale)) ctx.addIssue({ code: "custom", message: "duplicateLocale", path: ["translations", i] });
      seen.add(t.locale);
      const parsed = definitionSchemas[value.type as ExerciseType].safeParse(t.definition);
      if (!parsed.success) ctx.addIssue({ code: "custom", message: "invalidDefinition", path: ["translations", i] });
    });
  });
export type ExerciseInput = z.input<typeof exerciseSchema>;

export const reorderSchema = z.object({
  kind: z.enum(["programs", "modules", "contents", "exercises"]),
  parentId: id.nullable(),
  ids: z.array(id).max(1000),
});

export const statusSchema = z.object({
  entity: z.enum(["program", "module", "content"]),
  id,
  status: z.enum(STATUSES),
});

export const deleteSchema = z.object({ entity: z.enum(["program", "module", "content", "exercise"]), id });

export const uploadSchema = z.object({
  mime: z.string().max(100),
  size: z.number().int().positive(),
  name: z.string().trim().max(200),
  title: z.string().trim().max(120),
  locale: z.enum(LOCALES).nullable(),
});

export const impulseSchema = z
  .object({
    id: id.nullable(),
    locale: z.enum(LOCALES),
    title: trimmed(120).min(1),
    body: trimmed(2000).min(1),
    status: z.enum(["draft", "published"]),
    activeFrom: z.iso.date().nullable(),
    activeUntil: z.iso.date().nullable(),
  })
  .refine((v) => !v.activeFrom || !v.activeUntil || v.activeUntil >= v.activeFrom, {
    message: "dateOrder",
    path: ["activeUntil"],
  });
export type ImpulseInput = z.input<typeof impulseSchema>;

/** Neue Reihenfolge nach Verschieben eines Elements (Tastatur oder Ziehen). */
export function moveItem<T>(items: readonly T[], from: number, to: number): T[] {
  if (from === to || from < 0 || to < 0 || from >= items.length || to >= items.length) return [...items];
  const next = [...items];
  const [moved] = next.splice(from, 1);
  next.splice(to, 0, moved!);
  return next;
}

/** Leere Übersetzungen (ohne Titel) werden nicht gespeichert. */
export function filledTranslations<T extends { title: string }>(items: T[]) {
  return items.filter((t) => t.title.trim().length > 0);
}

/** Sprechender Slug aus einem Titel (Umlaute ersetzt). */
export function slugify(title: string) {
  return title
    .toLowerCase()
    .replace(/ä/g, "ae")
    .replace(/ö/g, "oe")
    .replace(/ü/g, "ue")
    .replace(/ß/g, "ss")
    .normalize("NFKD")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 60)
    .replace(/-+$/g, "");
}
