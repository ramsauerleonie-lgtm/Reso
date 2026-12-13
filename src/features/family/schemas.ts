import { z } from "zod";

/** Wählbare Zeiträume der Eltern-Fortschrittsansicht (Wochen). */
export const PERIODS = ["4", "8", "12", "26"] as const;
export type Period = (typeof PERIODS)[number];
export const DEFAULT_PERIOD: Period = "8";

export function isPeriod(value: unknown): value is Period {
  return typeof value === "string" && (PERIODS as readonly string[]).includes(value);
}

export const childIdSchema = z.uuid();

/** Ausgewähltes Kind aus `?child=` – sonst das erste verknüpfte Kind. */
export function pickChild<T extends { childId: string }>(children: T[], param: unknown): T | null {
  if (typeof param === "string" && childIdSchema.safeParse(param).success) {
    const match = children.find((c) => c.childId === param);
    if (match) return match;
  }
  return children[0] ?? null;
}

/** Datum (YYYY-MM-DD) als Mittag UTC – stabil über Zeitzonen beim Formatieren. */
export function dateOnly(value: string) {
  return new Date(`${value.slice(0, 10)}T12:00:00Z`);
}

export function percent(done: number, total: number) {
  return total > 0 ? Math.round((done / total) * 100) : 0;
}

/** Beginn des Zeitraums (heute minus n Wochen) als YYYY-MM-DD. */
export function periodStart(today: string, weeks: number) {
  const d = dateOnly(today);
  d.setUTCDate(d.getUTCDate() - weeks * 7 + 1);
  return d.toISOString().slice(0, 10);
}
