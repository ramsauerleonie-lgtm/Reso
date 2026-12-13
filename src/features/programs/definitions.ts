import { z } from "zod";

/**
 * Übungsdefinitionen (sprachabhängig in `exercise_translations.definition`) und
 * Antwortformate. Wird auf Server (Speichern) und Client (Darstellung) genutzt.
 */
export const EXERCISE_TYPES = [
  "single_choice",
  "multiple_choice",
  "free_text",
  "scale",
  "checklist",
  "matching",
  "reflection",
] as const;
export type ExerciseType = (typeof EXERCISE_TYPES)[number];

const text = (max: number) => z.string().trim().min(1).max(max);
const option = z.object({ id: z.string().regex(/^[a-z0-9_-]{1,20}$/), label: text(300) });

const base = { prompt: text(1000), hint: text(1000).optional() };

export const definitionSchemas = {
  single_choice: z.object({ ...base, options: z.array(option).min(2).max(12) }),
  multiple_choice: z.object({ ...base, options: z.array(option).min(2).max(12) }),
  free_text: z.object({
    ...base,
    placeholder: text(200).optional(),
    maxLength: z.number().int().min(10).max(4000).optional(),
  }),
  reflection: z.object({ ...base, placeholder: text(200).optional() }),
  scale: z
    .object({
      ...base,
      min: z.number().int().min(0).max(10),
      max: z.number().int().min(1).max(10),
      minLabel: text(60).optional(),
      maxLabel: text(60).optional(),
    })
    .refine((d) => d.max > d.min),
  checklist: z.object({ ...base, items: z.array(option).min(1).max(20) }),
  matching: z.object({
    ...base,
    pairs: z
      .array(z.object({ id: z.string().regex(/^[a-z0-9_-]{1,20}$/), left: text(200), right: text(300) }))
      .min(2)
      .max(10),
  }),
} satisfies Record<ExerciseType, z.ZodType>;

export type ExerciseDefinition<T extends ExerciseType = ExerciseType> = z.infer<(typeof definitionSchemas)[T]>;

export type Exercise = {
  [T in ExerciseType]: { id: string; type: T; position: number; definition: ExerciseDefinition<T> };
}[ExerciseType];

/** Parst eine gespeicherte Definition; ungültige Definitionen werden ausgelassen (nicht geraten). */
export function parseExercise(raw: {
  id: string;
  type: string;
  position: number;
  definition: unknown;
}): Exercise | null {
  if (!(EXERCISE_TYPES as readonly string[]).includes(raw.type)) return null;
  const type = raw.type as ExerciseType;
  const parsed = definitionSchemas[type].safeParse(raw.definition);
  if (!parsed.success) return null;
  return { id: raw.id, type, position: raw.position, definition: parsed.data } as Exercise;
}

// -----------------------------------------------------------------------------
// Antworten
// -----------------------------------------------------------------------------
export type Answer =
  | { kind: "choice"; selected: string[] }
  | { kind: "text"; text: string }
  | { kind: "scale"; value: number }
  | { kind: "checklist"; checked: string[] }
  | { kind: "matching"; matches: Record<string, string> };

const ids = z.array(z.string().max(20)).max(20);
export const answerSchema = z.discriminatedUnion("kind", [
  z.object({ kind: z.literal("choice"), selected: ids }),
  z.object({ kind: z.literal("text"), text: z.string().max(4000) }),
  z.object({ kind: z.literal("scale"), value: z.number().int().min(0).max(10) }),
  z.object({ kind: z.literal("checklist"), checked: ids }),
  z.object({
    kind: z.literal("matching"),
    matches: z.record(z.string().max(20), z.string().max(20)).refine((m) => Object.keys(m).length <= 10),
  }),
]);

/** Prüft, ob eine Antwort zur Übung passt (Typ, gültige IDs, Grenzen). */
export function validateAnswer(exercise: Exercise, answer: Answer): boolean {
  switch (exercise.type) {
    case "single_choice":
    case "multiple_choice": {
      if (answer.kind !== "choice") return false;
      const valid = new Set(exercise.definition.options.map((o) => o.id));
      if (exercise.type === "single_choice" && answer.selected.length > 1) return false;
      return answer.selected.every((id) => valid.has(id));
    }
    case "free_text":
    case "reflection":
      return (
        answer.kind === "text" &&
        answer.text.length <= ("maxLength" in exercise.definition ? (exercise.definition.maxLength ?? 4000) : 4000)
      );
    case "scale":
      return (
        answer.kind === "scale" && answer.value >= exercise.definition.min && answer.value <= exercise.definition.max
      );
    case "checklist": {
      if (answer.kind !== "checklist") return false;
      const valid = new Set(exercise.definition.items.map((o) => o.id));
      return answer.checked.every((id) => valid.has(id));
    }
    case "matching": {
      if (answer.kind !== "matching") return false;
      const valid = new Set(exercise.definition.pairs.map((p) => p.id));
      return Object.entries(answer.matches).every(([l, r]) => valid.has(l) && valid.has(r));
    }
  }
}

export function parseAnswer(raw: unknown): Answer | null {
  const parsed = answerSchema.safeParse(raw);
  return parsed.success ? parsed.data : null;
}

/** Ist eine Antwort „ausgefüllt“ (für Workbook-Fortschritt)? */
export function isAnswered(answer: Answer | null | undefined): boolean {
  if (!answer) return false;
  switch (answer.kind) {
    case "choice":
      return answer.selected.length > 0;
    case "text":
      return answer.text.trim().length > 0;
    case "scale":
      return true;
    case "checklist":
      return answer.checked.length > 0;
    case "matching":
      return Object.keys(answer.matches).length > 0;
  }
}
