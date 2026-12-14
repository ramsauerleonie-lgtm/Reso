import "server-only";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import type { AudienceRole, EventCategory, EventStatus, Reminder, Scope } from "./schemas";

/** Lesezugriffe für Veranstaltungen – nur über geprüfte Datenbankfunktionen. */

export type CalendarEvent = {
  id: string;
  title: string;
  category: EventCategory;
  scope: Scope;
  schoolName: string | null;
  className: string | null;
  startsAt: string;
  endsAt: string;
  location: string | null;
  meetingUrl: string | null;
  status: EventStatus;
  registration: "none" | "open";
  capacity: number | null;
  registeredCount: number;
  isRegistered: boolean;
  canManage: boolean;
};

export async function getCalendar(from: Date, to: Date): Promise<CalendarEvent[]> {
  const supabase = await createSupabaseServerClient();
  const { data } = await supabase.rpc("event_calendar", { p_from: from.toISOString(), p_to: to.toISOString() });
  return (data ?? []).map((e) => ({
    id: e.id,
    title: e.title,
    category: e.category as EventCategory,
    scope: e.scope as Scope,
    schoolName: e.school_name ?? null,
    className: e.class_name ?? null,
    startsAt: e.starts_at,
    endsAt: e.ends_at,
    location: e.location ?? null,
    meetingUrl: e.meeting_url ?? null,
    status: e.status as EventStatus,
    registration: e.registration as "none" | "open",
    capacity: e.capacity ?? null,
    registeredCount: e.registered_count,
    isRegistered: e.is_registered,
    canManage: e.can_manage,
  }));
}

export type EventDetail = {
  id: string;
  title: string;
  description: string | null;
  category: EventCategory;
  scope: Scope;
  schoolId: string | null;
  classId: string | null;
  audience: AudienceRole[];
  schoolName: string | null;
  className: string | null;
  location: string | null;
  meetingUrl: string | null;
  hasMeetingUrl: boolean;
  startsAt: string;
  endsAt: string;
  registration: "none" | "open";
  capacity: number | null;
  registrationClosesAt: string | null;
  status: EventStatus;
  registeredCount: number;
  isRegistered: boolean;
  remindMinutes: Reminder | null;
  canRegister: boolean;
  canManage: boolean;
  isDemo: boolean;
};

type RawDetail = {
  id: string;
  title: string;
  description: string | null;
  category: EventCategory;
  scope: Scope;
  school_id: string | null;
  class_id: string | null;
  audience: AudienceRole[];
  school_name: string | null;
  class_name: string | null;
  location: string | null;
  meeting_url: string | null;
  has_meeting_url: boolean;
  starts_at: string;
  ends_at: string;
  registration: "none" | "open";
  capacity: number | null;
  registration_closes_at: string | null;
  status: EventStatus;
  registered_count: number;
  is_registered: boolean;
  remind_minutes: Reminder | null;
  can_register: boolean;
  can_manage: boolean;
  is_demo: boolean;
};

export async function getEventDetail(id: string): Promise<EventDetail | null> {
  const supabase = await createSupabaseServerClient();
  const { data, error } = await supabase.rpc("event_detail", { p_id: id });
  if (error || !data) return null;
  const e = data as unknown as RawDetail;
  return {
    id: e.id,
    title: e.title,
    description: e.description,
    category: e.category,
    scope: e.scope,
    schoolId: e.school_id,
    classId: e.class_id,
    audience: e.audience,
    schoolName: e.school_name,
    className: e.class_name,
    location: e.location,
    meetingUrl: e.meeting_url,
    hasMeetingUrl: e.has_meeting_url,
    startsAt: e.starts_at,
    endsAt: e.ends_at,
    registration: e.registration,
    capacity: e.capacity,
    registrationClosesAt: e.registration_closes_at,
    status: e.status,
    registeredCount: e.registered_count,
    isRegistered: e.is_registered,
    remindMinutes: e.remind_minutes,
    canRegister: e.can_register,
    canManage: e.can_manage,
    isDemo: e.is_demo,
  };
}

export type Participant = { name: string; role: string; registeredAt: string };

export async function getParticipants(id: string): Promise<Participant[]> {
  const supabase = await createSupabaseServerClient();
  const { data } = await supabase.rpc("event_participants", { p_id: id });
  return (data ?? []).map((p) => ({ name: p.name, role: p.role, registeredAt: p.registered_at }));
}

export type EventReminder = { id: string; title: string; startsAt: string; status: EventStatus };

/** Anstehende Termine im gewählten Erinnerungsfenster (nur in der App; E-Mail/Push ab Phase 10). */
export async function getMyEventReminders(): Promise<EventReminder[]> {
  const supabase = await createSupabaseServerClient();
  const { data } = await supabase.rpc("my_event_reminders");
  return (data ?? []).map((e) => ({
    id: e.id,
    title: e.title,
    startsAt: e.starts_at,
    status: e.status as EventStatus,
  }));
}
