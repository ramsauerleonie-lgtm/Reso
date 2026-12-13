import { z } from "zod";

/** Projektbereich (Phase 7a) – Konstanten und Validierung (Grenzen wie in der Datenbank). */

export const THEMES = [
  "community",
  "appreciation",
  "sustainability",
  "generations",
  "creativity",
  "joy",
  "teamwork",
  "social",
  "other",
] as const;
export type Theme = (typeof THEMES)[number];

export const PROJECT_STATUSES = ["planning", "active", "completed", "archived"] as const;
export type ProjectStatus = (typeof PROJECT_STATUSES)[number];

export const TASK_STATUSES = ["todo", "doing", "done"] as const;
export type TaskStatus = (typeof TASK_STATUSES)[number];

export const RESULT_KINDS = ["result", "presentation"] as const;
export type ResultKind = (typeof RESULT_KINDS)[number];

export const VISIBILITIES = ["members", "class", "school"] as const;
export type Visibility = (typeof VISIBILITIES)[number];

export const PROJECT_TABS = ["overview", "tasks", "team", "materials", "exchange", "results"] as const;
export type ProjectTab = (typeof PROJECT_TABS)[number];

export const LIMITS = {
  title: 120,
  description: 4000,
  goals: 2000,
  taskTitle: 160,
  taskDescription: 2000,
  teamName: 60,
  milestoneTitle: 120,
  materialTitle: 120,
  materialNote: 2000,
  url: 500,
  comment: 2000,
  resultSummary: 2000,
  sectionHeading: 120,
  sectionBody: 4000,
  sections: 20,
  ideaDescription: 2000,
  note: 500,
} as const;

const id = z.uuid();
const optionalId = z.uuid().nullable();
const isoDate = z.iso.date().nullable();
const trimmed = (min: number, max: number) => z.string().trim().min(min).max(max);
const optionalText = (max: number) => z.string().trim().max(max).default("");

const datesInOrder = (v: { startsOn: string | null; endsOn: string | null }) =>
  !v.startsOn || !v.endsOn || v.endsOn >= v.startsOn;

export const projectSchema = z
  .object({
    title: trimmed(3, LIMITS.title),
    description: optionalText(LIMITS.description),
    goals: optionalText(LIMITS.goals),
    theme: z.enum(THEMES),
    startsOn: isoDate,
    endsOn: isoDate,
  })
  .refine(datesInOrder, { path: ["endsOn"], message: "dateOrder" });
export type ProjectInput = z.infer<typeof projectSchema>;

export const projectCreateSchema = z
  .object({
    schoolId: id,
    classId: optionalId,
    addClass: z.boolean().default(false),
    title: trimmed(3, LIMITS.title),
    description: optionalText(LIMITS.description),
    goals: optionalText(LIMITS.goals),
    theme: z.enum(THEMES),
    startsOn: isoDate,
    endsOn: isoDate,
  })
  .refine(datesInOrder, { path: ["endsOn"], message: "dateOrder" });
export type ProjectCreateInput = z.infer<typeof projectCreateSchema>;

export const taskSchema = z.object({
  projectId: id,
  taskId: optionalId,
  title: trimmed(1, LIMITS.taskTitle),
  description: optionalText(LIMITS.taskDescription),
  teamId: optionalId,
  assigneeId: optionalId,
  milestoneId: optionalId,
  dueOn: isoDate,
});
export type TaskInput = z.infer<typeof taskSchema>;

export const milestoneSchema = z.object({
  projectId: id,
  milestoneId: optionalId,
  title: trimmed(1, LIMITS.milestoneTitle),
  dueOn: isoDate,
});

export const teamSchema = z.object({ projectId: id, teamId: optionalId, name: trimmed(1, LIMITS.teamName) });

/** Nur https-Links (keine Skripte, kein unverschlüsseltes http); Dateien folgen mit der Medienprüfung. */
export const httpsUrl = z
  .string()
  .trim()
  .max(LIMITS.url)
  .refine((v) => {
    if (v === "") return true;
    if (/[\s<>"]/.test(v)) return false;
    try {
      return new URL(v).protocol === "https:";
    } catch {
      return false;
    }
  }, "httpsOnly");

export const materialSchema = z
  .object({
    projectId: id,
    materialId: optionalId,
    title: trimmed(1, LIMITS.materialTitle),
    url: httpsUrl.default(""),
    note: optionalText(LIMITS.materialNote),
  })
  .refine((v) => v.url !== "" || v.note !== "", { path: ["note"], message: "materialEmpty" });
export type MaterialInput = z.infer<typeof materialSchema>;

export const commentSchema = z.object({
  projectId: id,
  taskId: optionalId,
  body: trimmed(1, LIMITS.comment),
  isUpdate: z.boolean().default(false),
});

export const sectionSchema = z.object({
  heading: trimmed(1, LIMITS.sectionHeading),
  body: z.string().trim().max(LIMITS.sectionBody),
});
export type Section = z.infer<typeof sectionSchema>;

export const resultSchema = z.object({
  projectId: id,
  resultId: optionalId,
  kind: z.enum(RESULT_KINDS),
  title: trimmed(3, LIMITS.title),
  summary: optionalText(LIMITS.resultSummary),
  sections: z.array(sectionSchema).max(LIMITS.sections),
  teamId: optionalId,
});
export type ResultInput = z.infer<typeof resultSchema>;

export const ideaSchema = z.object({
  classId: id,
  title: trimmed(3, LIMITS.title),
  description: optionalText(LIMITS.ideaDescription),
});

export const ideaDecisionSchema = z.object({
  ideaId: id,
  accept: z.boolean(),
  note: optionalText(LIMITS.note),
});

export const partnershipDecisionSchema = z
  .object({
    partnershipId: id,
    side: z.enum(["owner", "partner"]),
    approve: z.boolean(),
    leadId: optionalId,
  })
  .refine((v) => !(v.side === "partner" && v.approve && !v.leadId), { path: ["leadId"], message: "leadRequired" });

/** Fortschritt aus Aufgaben (erledigt / gesamt) in Prozent – nur Aufgaben, nie Personen. */
export function taskProgress(done: number, total: number) {
  if (total <= 0) return 0;
  return Math.round((Math.min(done, total) / total) * 100);
}

export function isProjectTab(v: string | undefined): v is ProjectTab {
  return !!v && (PROJECT_TABS as readonly string[]).includes(v);
}
