import "server-only";
import { decryptOptional, isPrivateContentConfigured } from "@/lib/crypto/private-content";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import type { Dimension, JournalKind, Topic, TraitKind } from "./schemas";

/**
 * Persönliche Entwicklung: alle Abfragen laufen unter RLS mit der Sitzung der
 * Person. Tabellen sind ausschließlich für die Eigentümer:in lesbar; Lehrkräfte
 * erhalten einzelne Einträge nur über `open_shared_entry` (protokolliert).
 */

export type Values = Record<Dimension, number | null>;

export type Share = {
  id: string;
  teacherId: string;
  teacherName: string | null;
  className: string | null;
  createdAt: string;
  revokedAt: string | null;
  views: string[];
};

export type Checkin = {
  id: string;
  createdAt: string;
  updatedAt: string;
  values: Values;
  topics: Topic[];
  note: string | null;
  reflection: string | null;
  unreadable: boolean;
};

export type CheckinDetail = Checkin & { shares: Share[] };

export type JournalEntry = {
  id: string;
  kind: JournalKind;
  title: string | null;
  body: string | null;
  createdAt: string;
  updatedAt: string;
  unreadable: boolean;
};

export type JournalDetail = JournalEntry & { shares: Share[] };

type CheckinRow = {
  id: string;
  user_id: string;
  created_at: string;
  updated_at: string;
  energy: number | null;
  calm: number | null;
  connection: number | null;
  confidence: number | null;
  topics: string[];
  note_enc: string | null;
  reflection_enc: string | null;
};

const CHECKIN_COLUMNS =
  "id, user_id, created_at, updated_at, energy, calm, connection, confidence, topics, note_enc, reflection_enc";

export function privateContentReady() {
  return isPrivateContentConfigured();
}

function toCheckin(row: CheckinRow): Checkin {
  const note = decryptOptional(row.note_enc, row.user_id, "checkin.note");
  const reflection = decryptOptional(row.reflection_enc, row.user_id, "checkin.reflection");
  return {
    id: row.id,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
    values: { energy: row.energy, calm: row.calm, connection: row.connection, confidence: row.confidence },
    topics: row.topics as Topic[],
    note: note.text,
    reflection: reflection.text,
    unreadable: note.unreadable || reflection.unreadable,
  };
}

type JournalRow = {
  id: string;
  user_id: string;
  kind: string;
  title_enc: string | null;
  body_enc: string;
  created_at: string;
  updated_at: string;
};

function toJournal(row: JournalRow): JournalEntry {
  const title = decryptOptional(row.title_enc, row.user_id, "journal.title");
  const body = decryptOptional(row.body_enc, row.user_id, "journal.body");
  return {
    id: row.id,
    kind: row.kind as JournalKind,
    title: title.text,
    body: body.text,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
    unreadable: title.unreadable || body.unreadable,
  };
}

async function sharesFor(column: "checkin_id" | "journal_id", id: string): Promise<Share[]> {
  const supabase = await createSupabaseServerClient();
  const { data } = await supabase
    .from("entry_shares")
    .select("id, teacher_id, created_at, revoked_at, classes(name), entry_access_log(viewed_at)")
    .eq(column, id)
    .order("created_at", { ascending: false });
  const rows = data ?? [];
  const teacherIds = [...new Set(rows.map((r) => r.teacher_id))];
  const { data: profiles } = teacherIds.length
    ? await supabase.from("profiles").select("id, display_name").in("id", teacherIds)
    : { data: [] };
  const names = new Map((profiles ?? []).map((p) => [p.id, p.display_name]));
  return rows.map((r) => ({
    id: r.id,
    teacherId: r.teacher_id,
    teacherName: names.get(r.teacher_id) ?? null,
    className: r.classes?.name ?? null,
    createdAt: r.created_at,
    revokedAt: r.revoked_at,
    views: (r.entry_access_log ?? [])
      .map((l) => l.viewed_at)
      .sort()
      .reverse(),
  }));
}

export async function getCheckins(fromIso?: string, toIso?: string, limit = 400): Promise<Checkin[]> {
  const supabase = await createSupabaseServerClient();
  let query = supabase.from("checkins").select(CHECKIN_COLUMNS).order("created_at", { ascending: false }).limit(limit);
  if (fromIso) query = query.gte("created_at", fromIso);
  if (toIso) query = query.lt("created_at", toIso);
  const { data } = await query;
  return (data ?? []).map(toCheckin);
}

export async function getCheckin(id: string): Promise<CheckinDetail | null> {
  const supabase = await createSupabaseServerClient();
  const { data } = await supabase.from("checkins").select(CHECKIN_COLUMNS).eq("id", id).maybeSingle();
  if (!data) return null;
  return { ...toCheckin(data), shares: await sharesFor("checkin_id", id) };
}

export async function getJournal(kind?: JournalKind): Promise<JournalEntry[]> {
  const supabase = await createSupabaseServerClient();
  let query = supabase
    .from("journal_entries")
    .select("id, user_id, kind, title_enc, body_enc, created_at, updated_at")
    .order("created_at", { ascending: false })
    .limit(500);
  if (kind) query = query.eq("kind", kind);
  const { data } = await query;
  return (data ?? []).map(toJournal);
}

export async function getJournalEntry(id: string): Promise<JournalDetail | null> {
  const supabase = await createSupabaseServerClient();
  const { data } = await supabase
    .from("journal_entries")
    .select("id, user_id, kind, title_enc, body_enc, created_at, updated_at")
    .eq("id", id)
    .maybeSingle();
  if (!data) return null;
  return { ...toJournal(data), shares: await sharesFor("journal_id", id) };
}

export type ShareTarget = { teacherId: string; teacherName: string; className: string };

export async function getShareTargets(): Promise<ShareTarget[]> {
  const supabase = await createSupabaseServerClient();
  const { data } = await supabase.rpc("my_share_targets");
  const seen = new Set<string>();
  return (data ?? [])
    .filter((r) => (seen.has(r.teacher_id) ? false : (seen.add(r.teacher_id), true)))
    .map((r) => ({ teacherId: r.teacher_id, teacherName: r.teacher_name, className: r.class_name }));
}

export type Goal = {
  id: string;
  title: string;
  note: string | null;
  targetDate: string | null;
  status: "active" | "achieved" | "paused";
  achievedAt: string | null;
  createdAt: string;
  steps: { id: string; label: string; done: boolean; position: number }[];
};

export async function getGoals(): Promise<Goal[]> {
  const supabase = await createSupabaseServerClient();
  const { data } = await supabase
    .from("personal_goals")
    .select("id, title, note, target_date, status, achieved_at, created_at, goal_steps(id, label, done_at, position)")
    .order("created_at", { ascending: false });
  return (data ?? []).map((g) => ({
    id: g.id,
    title: g.title,
    note: g.note,
    targetDate: g.target_date,
    status: g.status as Goal["status"],
    achievedAt: g.achieved_at,
    createdAt: g.created_at,
    steps: (g.goal_steps ?? [])
      .map((s) => ({ id: s.id, label: s.label, done: Boolean(s.done_at), position: s.position }))
      .sort((a, b) => a.position - b.position),
  }));
}

export type Trait = { id: string; kind: TraitKind; label: string };

export async function getTraits(): Promise<Trait[]> {
  const supabase = await createSupabaseServerClient();
  const { data } = await supabase.from("personal_traits").select("id, kind, label").order("created_at");
  return (data ?? []).map((t) => ({ id: t.id, kind: t.kind as TraitKind, label: t.label }));
}

export type Badge = { key: string; metric: string; threshold: number; progress: number; earnedAt: string | null };
export type Achievements = {
  points: number;
  counts: {
    contents: number;
    exercises: number;
    modules: number;
    goals: number;
    learning_days: number;
    project_tasks: number;
    projects: number;
  };
  badges: Badge[];
};

export async function getAchievements(): Promise<Achievements | null> {
  const supabase = await createSupabaseServerClient();
  const { data, error } = await supabase.rpc("my_achievements");
  if (error || !data) return null;
  const d = data as {
    points: number;
    counts: Achievements["counts"];
    badges: { key: string; metric: string; threshold: number; progress: number; earned_at: string | null }[];
  };
  return {
    points: d.points,
    counts: d.counts,
    badges: d.badges.map((b) => ({
      key: b.key,
      metric: b.metric,
      threshold: b.threshold,
      progress: b.progress,
      earnedAt: b.earned_at,
    })),
  };
}

export type SharingMode = "ask_each_time" | "always_private";

export type PrivacyOverview = {
  sharingMode: SharingMode;
  checkins: number;
  journal: number;
  shared: number;
  views: number;
};

export async function getPrivacyOverview(): Promise<PrivacyOverview | null> {
  const supabase = await createSupabaseServerClient();
  const { data, error } = await supabase.rpc("my_privacy_overview");
  if (error || !data) return null;
  const d = data as Record<string, unknown>;
  return {
    sharingMode: (d.sharing_mode as SharingMode) ?? "ask_each_time",
    checkins: Number(d.checkins ?? 0),
    journal: Number(d.journal ?? 0),
    shared: Number(d.shared ?? 0),
    views: Number(d.views ?? 0),
  };
}

export type MyShare = Share & { entryType: "checkin" | "journal"; entryId: string };

/** Alle eigenen Freigaben (aktiv und widerrufen) mit Abrufen – für „Datenschutz & Freigaben“. */
export async function getMyShares(): Promise<MyShare[]> {
  const supabase = await createSupabaseServerClient();
  const { data } = await supabase
    .from("entry_shares")
    .select(
      "id, teacher_id, checkin_id, journal_id, created_at, revoked_at, classes(name), entry_access_log(viewed_at)",
    )
    .order("created_at", { ascending: false })
    .limit(200);
  const rows = data ?? [];
  const teacherIds = [...new Set(rows.map((r) => r.teacher_id))];
  const { data: profiles } = teacherIds.length
    ? await supabase.from("profiles").select("id, display_name").in("id", teacherIds)
    : { data: [] };
  const names = new Map((profiles ?? []).map((p) => [p.id, p.display_name]));
  return rows.map((r) => ({
    id: r.id,
    entryType: r.checkin_id ? "checkin" : "journal",
    entryId: (r.checkin_id ?? r.journal_id)!,
    teacherId: r.teacher_id,
    teacherName: names.get(r.teacher_id) ?? null,
    className: r.classes?.name ?? null,
    createdAt: r.created_at,
    revokedAt: r.revoked_at,
    views: (r.entry_access_log ?? [])
      .map((l) => l.viewed_at)
      .sort()
      .reverse(),
  }));
}

export type CalendarItem =
  | { type: "checkin"; at: string; id: string }
  | { type: "exercise" | "learning"; at: string; title: string | null; href: string | null };

/** Eigene Aktivitäten eines Monats (Check-ins, Übungen, Lernen) für den Kalender. */
export async function getCalendarItems(fromIso: string, toIso: string, locale: string): Promise<CalendarItem[]> {
  const supabase = await createSupabaseServerClient();
  const [{ data: checkins }, { data: events }] = await Promise.all([
    supabase
      .from("checkins")
      .select("id, created_at")
      .gte("created_at", fromIso)
      .lt("created_at", toIso)
      .order("created_at"),
    supabase
      .from("learning_events")
      .select(
        "occurred_at, content_id, module_contents(kind, position, content_translations(locale, title), modules(position, programs(slug)))",
      )
      .eq("kind", "completed")
      .gte("occurred_at", fromIso)
      .lt("occurred_at", toIso)
      .order("occurred_at")
      .limit(1000),
  ]);
  const items: CalendarItem[] = (checkins ?? []).map((c) => ({ type: "checkin", at: c.created_at, id: c.id }));
  for (const e of events ?? []) {
    const c = e.module_contents;
    const translations = c?.content_translations ?? [];
    const title =
      translations.find((t) => t.locale === locale)?.title ?? translations.find((t) => t.locale === "de")?.title;
    const slug = c?.modules?.programs?.slug;
    items.push({
      type: c?.kind === "exercise" ? "exercise" : "learning",
      at: e.occurred_at,
      title: title ?? null,
      href: slug && c?.modules ? `/programs/${slug}/modules/${c.modules.position}/${e.content_id}` : null,
    });
  }
  return items.sort((a, b) => a.at.localeCompare(b.at));
}

// --- Lehrkräfte: geteilte Einträge ------------------------------------------------

export type SharedSummary = {
  shareId: string;
  entryType: "checkin" | "journal";
  ownerName: string;
  className: string;
  sharedAt: string;
  entryUpdatedAt: string | null;
  lastViewedAt: string | null;
};

export async function getSharedWithMe(): Promise<SharedSummary[]> {
  const supabase = await createSupabaseServerClient();
  const { data } = await supabase.rpc("shared_with_me");
  return (data ?? []).map((r) => ({
    shareId: r.share_id,
    entryType: r.entry_type as "checkin" | "journal",
    ownerName: r.owner_name,
    className: r.class_name,
    sharedAt: r.shared_at,
    entryUpdatedAt: r.entry_updated_at,
    lastViewedAt: r.last_viewed_at,
  }));
}

export type SharedEntry = {
  shareId: string;
  ownerName: string;
  className: string;
  entryType: "checkin" | "journal";
  kind: JournalKind | null;
  values: Values;
  topics: Topic[];
  note: string | null;
  reflection: string | null;
  title: string | null;
  body: string | null;
  createdAt: string;
  updatedAt: string;
  sharedAt: string;
  unreadable: boolean;
};

/** Öffnet eine Freigabe. Jeder Aufruf wird in der Datenbank protokolliert und ist für die Schüler:in sichtbar. */
export async function openSharedEntry(shareId: string): Promise<SharedEntry | null> {
  const supabase = await createSupabaseServerClient();
  const { data, error } = await supabase.rpc("open_shared_entry", { p_share: shareId });
  const row = data?.[0];
  if (error || !row) return null;
  const note = decryptOptional(row.note_enc, row.owner_id, "checkin.note");
  const reflection = decryptOptional(row.reflection_enc, row.owner_id, "checkin.reflection");
  const title = decryptOptional(row.title_enc, row.owner_id, "journal.title");
  const body = decryptOptional(row.body_enc, row.owner_id, "journal.body");
  return {
    shareId: row.share_id,
    ownerName: row.owner_name,
    className: row.class_name,
    entryType: row.entry_type as "checkin" | "journal",
    kind: (row.kind as JournalKind | null) ?? null,
    values: { energy: row.energy, calm: row.calm, connection: row.connection, confidence: row.confidence },
    topics: (row.topics ?? []) as Topic[],
    note: note.text,
    reflection: reflection.text,
    title: title.text,
    body: body.text,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
    sharedAt: row.shared_at,
    unreadable: note.unreadable || reflection.unreadable || title.unreadable || body.unreadable,
  };
}
