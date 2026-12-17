import { z } from "zod";
import { AUDIENCE_FOR_SCOPE, AUDIENCE_ROLES, SCOPES } from "@/features/events/schemas";

/** Umfragen (§32). Grenzen gleich wie in der Datenbank (`public.save_survey`, `submit_survey`). */

export const QUESTION_KINDS = ["single_choice", "multiple_choice", "scale", "free_text"] as const;
export type QuestionKind = (typeof QUESTION_KINDS)[number];
export const RECURRENCES = ["none", "weekly", "monthly"] as const;
export type Recurrence = (typeof RECURRENCES)[number];
export const SURVEY_STATUSES = ["draft", "published", "closed"] as const;
export type SurveyStatus = (typeof SURVEY_STATUSES)[number];

/** Freigegeben: Zahlen erst ab 5 Antworten, Freitext erst ab 10 (anonyme Umfragen). */
export const MIN_RESPONSES = 5;
export const MIN_TEXT_RESPONSES = 10;
export const MAX_QUESTIONS = 30;

const option = z.object({
  id: z.string().regex(/^[a-z0-9_-]{1,20}$/),
  label: z.string().trim().min(1).max(200),
});

export const questionSchema = z
  .object({
    kind: z.enum(QUESTION_KINDS),
    prompt: z.string().trim().min(1).max(500),
    options: z.array(option).max(12),
    scale_min: z.number().int().min(0).max(10).nullable(),
    scale_max: z.number().int().min(1).max(10).nullable(),
    min_label: z.string().trim().max(60),
    max_label: z.string().trim().max(60),
    required: z.boolean(),
  })
  .refine((q) => !(q.kind === "single_choice" || q.kind === "multiple_choice") || q.options.length >= 2, {
    path: ["options"],
    message: "options",
  })
  .refine((q) => new Set(q.options.map((o) => o.id)).size === q.options.length, { path: ["options"], message: "ids" })
  .refine((q) => q.kind !== "scale" || (q.scale_min !== null && q.scale_max !== null && q.scale_min < q.scale_max), {
    path: ["scale_min"],
    message: "scale",
  });
export type QuestionInput = z.input<typeof questionSchema>;

export const surveySchema = z
  .object({
    id: z.guid().nullable(),
    scope: z.enum(SCOPES),
    schoolId: z.guid().nullable(),
    classId: z.guid().nullable(),
    audience: z.array(z.enum(AUDIENCE_ROLES)).min(1).max(4),
    anonymous: z.boolean(),
    title: z.string().trim().min(1).max(160),
    description: z.string().max(2000),
    opensAt: z.iso.datetime({ offset: true }).nullable(),
    closesAt: z.iso.datetime({ offset: true }).nullable(),
    recurrence: z.enum(RECURRENCES),
    /** null = Fragen unverändert (nach den ersten Antworten Pflicht). */
    questions: z.array(questionSchema).min(1).max(MAX_QUESTIONS).nullable(),
  })
  // Schüler:innen nur anonym (freigegeben).
  .refine((s) => s.anonymous || !s.audience.includes("student"), { path: ["anonymous"], message: "students" })
  .refine((s) => s.audience.every((a) => AUDIENCE_FOR_SCOPE[s.scope].includes(a)), {
    path: ["audience"],
    message: "scope",
  })
  .refine((s) => !s.opensAt || !s.closesAt || new Date(s.closesAt) > new Date(s.opensAt), {
    path: ["closesAt"],
    message: "order",
  });
export type SurveyInput = z.input<typeof surveySchema>;

/** Antworten: { [frageId]: { choices } | { text } | { scale } } */
export const answerSchema = z.union([
  z.object({ choices: z.array(z.string().max(20)).max(12) }),
  z.object({ text: z.string().max(2000) }),
  z.object({ scale: z.number().int().min(0).max(10) }),
]);
export const answersSchema = z.record(z.guid(), answerSchema);
export type Answers = z.infer<typeof answersSchema>;

export type SurveyQuestion = {
  id: string;
  kind: QuestionKind;
  prompt: string;
  options: { id: string; label: string }[];
  scale_min: number | null;
  scale_max: number | null;
  min_label: string | null;
  max_label: string | null;
  required: boolean;
};

/** Pflichtfragen ohne Antwort (für die Prüfung im Browser vor dem Absenden). */
export function missingRequired(questions: SurveyQuestion[], answers: Answers) {
  return questions
    .filter((q) => q.required)
    .filter((q) => {
      const a = answers[q.id];
      if (!a) return true;
      if ("choices" in a) return a.choices.length === 0;
      if ("text" in a) return a.text.trim() === "";
      return false;
    })
    .map((q) => q.id);
}

export type QuestionResult = {
  id: string;
  kind: QuestionKind;
  prompt: string;
  options: { id: string; label: string }[];
  scale_min: number | null;
  scale_max: number | null;
  min_label: string | null;
  max_label: string | null;
  answered: number;
  counts: Record<string, number> | null;
  average: number | null;
  texts: { text: string; name: string | null }[] | null;
};

export type SurveyResults = {
  id: string;
  title: string;
  is_anonymous: boolean;
  recurrence: Recurrence;
  round: string;
  responses: number;
  hidden: boolean;
  text_hidden: boolean;
  rounds: string[];
  questions: QuestionResult[];
};

/**
 * Zusammenfassung als Tabelle (für CSV): je Frage und Option die Anzahl, bei Skalen zusätzlich
 * der Mittelwert. Freitext nur als Anzahl – Inhalte gehören nicht in den Export anonymer Umfragen.
 */
export function summaryRows(
  results: SurveyResults,
  labels: { question: string; answer: string; count: string; average: string; texts: string },
) {
  const rows: string[][] = [[labels.question, labels.answer, labels.count]];
  results.questions.forEach((q, i) => {
    const title = `${i + 1}. ${q.prompt}`;
    if (q.kind === "single_choice" || q.kind === "multiple_choice") {
      for (const o of q.options) rows.push([title, o.label, String(q.counts?.[o.id] ?? 0)]);
    } else if (q.kind === "scale") {
      for (let v = q.scale_min ?? 0; v <= (q.scale_max ?? 0); v++)
        rows.push([title, String(v), String(q.counts?.[v] ?? 0)]);
      rows.push([title, labels.average, q.average === null ? "" : String(q.average)]);
    } else {
      rows.push([title, labels.texts, String(q.answered)]);
    }
  });
  return rows;
}
