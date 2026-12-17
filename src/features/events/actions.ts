"use server";

import { refresh } from "next/cache";
import { z } from "zod";
import { getCurrentUser } from "@/lib/auth/session";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { eventSchema, EVENT_STATUSES, REMINDERS, type EventInput } from "./schemas";

/** Veranstaltungen – Schreibwege. Rechte, Zielgruppen, Plätze und Fristen prüft die Datenbank. */

export type EventError =
  | "notAllowed"
  | "invalidInput"
  | "full"
  | "closed"
  | "hasRegistrations"
  | "limitReached"
  | "notFound"
  | "demoReadOnly"
  | "generic";
export type EventResult<T = undefined> = { ok: true; data?: T } | { ok: false; error: EventError };

function dbError(error: { code?: string } | null): EventError {
  switch (error?.code) {
    case "42501":
      return "notAllowed";
    case "22023":
      return "invalidInput";
    case "RS409":
      return "full";
    case "RS423":
      return "closed";
    case "RS424":
      return "hasRegistrations";
    case "RS429":
      return "limitReached";
    case "P0002":
      return "notFound";
    case "RS451":
      return "demoReadOnly";
    default:
      return "generic";
  }
}

async function call<T>(fn: string, args: Record<string, unknown>): Promise<EventResult<T>> {
  if (!(await getCurrentUser())) return { ok: false, error: "notAllowed" };
  const supabase = await createSupabaseServerClient();
  const { data, error } = await (
    supabase.rpc as unknown as (
      f: string,
      a: Record<string, unknown>,
    ) => Promise<{ data: T; error: { code?: string } | null }>
  )(fn, args);
  if (error) return { ok: false, error: dbError(error) };
  refresh();
  return { ok: true, data };
}

const id = z.guid();
const reminder = z.union([z.literal(REMINDERS[0]), z.literal(REMINDERS[1])]).nullable();

export async function saveEventAction(input: EventInput): Promise<EventResult<string>> {
  const v = eventSchema.safeParse(input);
  if (!v.success) return { ok: false, error: "invalidInput" };
  const e = v.data;
  return call<string>("save_event", {
    p_id: e.id,
    p_scope: e.scope,
    p_school: e.scope === "school" ? e.schoolId : null,
    p_class: e.scope === "class" ? e.classId : null,
    p_audience: e.audience,
    p_category: e.category,
    p_title: e.title,
    p_description: e.description,
    p_location: e.location,
    p_meeting_url: e.meetingUrl,
    p_starts: e.startsAt,
    p_ends: e.endsAt,
    p_registration: e.registration,
    p_capacity: e.registration === "open" ? e.capacity : null,
    p_registration_closes: e.registration === "open" ? e.registrationClosesAt : null,
  });
}

export async function setEventStatusAction(eventId: string, status: string): Promise<EventResult> {
  const v = z.object({ id, status: z.enum(EVENT_STATUSES) }).safeParse({ id: eventId, status });
  if (!v.success) return { ok: false, error: "invalidInput" };
  return call("set_event_status", { p_id: v.data.id, p_status: v.data.status });
}

export async function deleteEventAction(eventId: string): Promise<EventResult> {
  const v = id.safeParse(eventId);
  if (!v.success) return { ok: false, error: "invalidInput" };
  return call("delete_event", { p_id: v.data });
}

export async function registerEventAction(eventId: string, remind: number | null): Promise<EventResult> {
  const v = z.object({ id, remind: reminder }).safeParse({ id: eventId, remind });
  if (!v.success) return { ok: false, error: "invalidInput" };
  return call("register_event", { p_id: v.data.id, p_remind: v.data.remind });
}

export async function cancelRegistrationAction(eventId: string): Promise<EventResult> {
  const v = id.safeParse(eventId);
  if (!v.success) return { ok: false, error: "invalidInput" };
  return call("cancel_event_registration", { p_id: v.data });
}

export async function setReminderAction(eventId: string, remind: number | null): Promise<EventResult> {
  const v = z.object({ id, remind: reminder }).safeParse({ id: eventId, remind });
  if (!v.success) return { ok: false, error: "invalidInput" };
  return call("set_event_reminder", { p_id: v.data.id, p_remind: v.data.remind });
}
