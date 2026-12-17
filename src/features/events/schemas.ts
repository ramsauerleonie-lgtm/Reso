import { z } from "zod";

/** Veranstaltungen (§33). Grenzen gleich wie in der Datenbank (`public.save_event`). */

export const EVENT_CATEGORIES = [
  "workshop",
  "seminar",
  "online_meeting",
  "school_of_joy",
  "teacher_training",
  "parent_event",
  "school_project",
] as const;
export type EventCategory = (typeof EVENT_CATEGORIES)[number];

export const EVENT_STATUSES = ["draft", "published", "cancelled"] as const;
export type EventStatus = (typeof EVENT_STATUSES)[number];

export const SCOPES = ["global", "school", "class"] as const;
export type Scope = (typeof SCOPES)[number];

export const AUDIENCE_ROLES = ["student", "teacher", "parent", "private_participant"] as const;
export type AudienceRole = (typeof AUDIENCE_ROLES)[number];

/** Erlaubte Zielgruppen je Bereich (wie `private.audience_fits`). */
export const AUDIENCE_FOR_SCOPE: Record<Scope, readonly AudienceRole[]> = {
  class: ["student", "parent"],
  school: ["student", "teacher", "parent"],
  global: AUDIENCE_ROLES,
};

export const REMINDERS = [60, 1440] as const;
export type Reminder = (typeof REMINDERS)[number];

export const MAX_EVENT_DAYS = 14;

/** Nur https-Links ohne Leer- und Steuerzeichen (wie die Datenbankprüfung). */
export function isMeetingUrl(value: string) {
  return /^https:\/\/[^\s"<>]+$/.test(value) && value.length <= 500;
}

export const eventSchema = z
  .object({
    id: z.guid().nullable(),
    scope: z.enum(SCOPES),
    schoolId: z.guid().nullable(),
    classId: z.guid().nullable(),
    audience: z.array(z.enum(AUDIENCE_ROLES)).min(1).max(4),
    category: z.enum(EVENT_CATEGORIES),
    title: z.string().trim().min(1).max(160),
    description: z.string().max(4000),
    location: z.string().trim().max(200),
    meetingUrl: z
      .string()
      .trim()
      .refine((v) => v === "" || isMeetingUrl(v), "https"),
    startsAt: z.iso.datetime({ offset: true }),
    endsAt: z.iso.datetime({ offset: true }),
    registration: z.enum(["none", "open"]),
    capacity: z.number().int().min(1).max(10000).nullable(),
    registrationClosesAt: z.iso.datetime({ offset: true }).nullable(),
  })
  .refine((e) => new Date(e.endsAt) > new Date(e.startsAt), { path: ["endsAt"], message: "order" })
  .refine((e) => new Date(e.endsAt).getTime() - new Date(e.startsAt).getTime() <= MAX_EVENT_DAYS * 86_400_000, {
    path: ["endsAt"],
    message: "length",
  })
  .refine((e) => !e.registrationClosesAt || new Date(e.registrationClosesAt) <= new Date(e.endsAt), {
    path: ["registrationClosesAt"],
    message: "order",
  })
  .refine((e) => e.audience.every((a) => AUDIENCE_FOR_SCOPE[e.scope].includes(a)), {
    path: ["audience"],
    message: "scope",
  })
  .refine((e) => (e.scope === "school" ? !!e.schoolId : e.scope === "class" ? !!e.classId : true), {
    path: ["scope"],
    message: "target",
  });
export type EventInput = z.input<typeof eventSchema>;

/** Monat aus `?m=YYYY-MM` (sonst aktueller Monat), als Bereich in UTC mit einem Tag Puffer. */
export function monthRange(param: string | undefined, now = new Date()) {
  const m = /^(\d{4})-(0[1-9]|1[0-2])$/.exec(param ?? "");
  const year = m ? Number(m[1]) : now.getUTCFullYear();
  const month = m ? Number(m[2]) - 1 : now.getUTCMonth();
  const from = new Date(Date.UTC(year, month, 1) - 86_400_000);
  const to = new Date(Date.UTC(year, month + 1, 1) + 86_400_000);
  const key = (y: number, mo: number) => {
    const d = new Date(Date.UTC(y, mo, 1));
    return `${d.getUTCFullYear()}-${String(d.getUTCMonth() + 1).padStart(2, "0")}`;
  };
  return {
    from,
    to,
    month: key(year, month),
    prev: key(year, month - 1),
    next: key(year, month + 1),
    first: new Date(Date.UTC(year, month, 15)),
  };
}
