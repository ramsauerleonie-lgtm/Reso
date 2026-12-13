import { z } from "zod";

/** Freiwillige Selbsteinschätzung (Master-Prompt §19). Werte werden nie interpretiert oder bewertet. */
export const DIMENSIONS = ["energy", "calm", "connection", "confidence"] as const;
export type Dimension = (typeof DIMENSIONS)[number];

export const TOPICS = ["school", "friends", "family", "self"] as const;
export type Topic = (typeof TOPICS)[number];

export const JOURNAL_KINDS = ["reflection", "success", "change"] as const;
export type JournalKind = (typeof JOURNAL_KINDS)[number];

export const TRAIT_KINDS = ["strength", "interest"] as const;
export type TraitKind = (typeof TRAIT_KINDS)[number];

export const LIMITS = {
  note: 200,
  reflection: 500,
  journalTitle: 120,
  journalBody: 5000,
  goalTitle: 120,
  goalNote: 500,
  stepLabel: 120,
  traitLabel: 60,
} as const;

const scale = z.number().int().min(1).max(5).nullable().optional();
const optionalText = (max: number) =>
  z
    .string()
    .max(max * 2)
    .transform((s) => s.trim())
    .refine((s) => s.length <= max, { message: "tooLong" })
    .optional();

export const checkinSchema = z
  .object({
    energy: scale,
    calm: scale,
    connection: scale,
    confidence: scale,
    note: optionalText(LIMITS.note),
    reflection: optionalText(LIMITS.reflection),
    topics: z.array(z.enum(TOPICS)).max(4).default([]),
    shareWith: z.uuid().nullable().optional(),
  })
  .refine(
    (v) =>
      DIMENSIONS.some((d) => v[d] != null) || Boolean(v.note) || Boolean(v.reflection) || (v.topics?.length ?? 0) > 0,
    { message: "empty" },
  );
export type CheckinInput = z.input<typeof checkinSchema>;

export const journalSchema = z.object({
  kind: z.enum(JOURNAL_KINDS),
  title: optionalText(LIMITS.journalTitle),
  body: z
    .string()
    .max(LIMITS.journalBody * 2)
    .transform((s) => s.trim())
    .refine((s) => s.length >= 1 && s.length <= LIMITS.journalBody, { message: "length" }),
});
export type JournalInput = z.input<typeof journalSchema>;

const dateString = z.string().regex(/^\d{4}-\d{2}-\d{2}$/);

export const goalSchema = z.object({
  title: z
    .string()
    .transform((s) => s.trim())
    .refine((s) => s.length >= 1 && s.length <= LIMITS.goalTitle, { message: "length" }),
  note: optionalText(LIMITS.goalNote),
  targetDate: dateString.nullable().optional(),
  steps: z
    .array(
      z
        .string()
        .transform((s) => s.trim())
        .refine((s) => s.length <= LIMITS.stepLabel),
    )
    .max(20)
    .default([]),
});
export type GoalInput = z.input<typeof goalSchema>;

export const traitSchema = z.object({
  kind: z.enum(TRAIT_KINDS),
  label: z
    .string()
    .transform((s) => s.trim())
    .refine((s) => s.length >= 1 && s.length <= LIMITS.traitLabel, { message: "length" }),
});

/** Kalendermonat `YYYY-MM` (Standard: aktueller Monat in Europe/Berlin). */
export function parseMonth(value: string | undefined, today: string): { year: number; month: number } {
  const match = /^(\d{4})-(\d{2})$/.exec(value ?? "");
  const [y, m] = match ? [Number(match[1]), Number(match[2])] : today.split("-").map(Number);
  if (!y || !m || m < 1 || m > 12 || y < 2020 || y > 2100) {
    const [ty, tm] = today.split("-").map(Number);
    return { year: ty!, month: tm! };
  }
  return { year: y, month: m };
}

/** Datum in Europe/Berlin als `YYYY-MM-DD`. */
export function berlinDate(date: Date): string {
  return new Intl.DateTimeFormat("en-CA", {
    timeZone: "Europe/Berlin",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(date);
}

/** Tagesmittel je Dimension für die persönliche Auswertung (nur eigene Daten, keine Interpretation). */
export function dailyAverages(
  rows: { createdAt: string; values: Partial<Record<Dimension, number | null>> }[],
  days: string[],
): Record<Dimension, { date: string; value: number | null }[]> {
  const result = {} as Record<Dimension, { date: string; value: number | null }[]>;
  for (const d of DIMENSIONS) {
    result[d] = days.map((date) => {
      const vals = rows
        .filter((r) => berlinDate(new Date(r.createdAt)) === date)
        .map((r) => r.values[d])
        .filter((v): v is number => typeof v === "number");
      return {
        date,
        value: vals.length ? Math.round((vals.reduce((a, b) => a + b, 0) / vals.length) * 10) / 10 : null,
      };
    });
  }
  return result;
}

/** Liste der Kalendertage von `from` bis `to` (inklusive), als `YYYY-MM-DD`. */
export function dayRange(from: string, to: string): string[] {
  const out: string[] = [];
  const cur = new Date(`${from}T12:00:00Z`);
  const end = new Date(`${to}T12:00:00Z`);
  while (cur <= end && out.length < 400) {
    out.push(cur.toISOString().slice(0, 10));
    cur.setUTCDate(cur.getUTCDate() + 1);
  }
  return out;
}

export function addDays(date: string, days: number): string {
  const d = new Date(`${date}T12:00:00Z`);
  d.setUTCDate(d.getUTCDate() + days);
  return d.toISOString().slice(0, 10);
}
