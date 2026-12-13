import "server-only";
import { io } from "next/cache";
import { createSupabaseServerClient } from "@/lib/supabase/server";

/** Schulen, in denen die Person als Lehrkraft aktiv ist (RLS: eigene Mitgliedschaften). */
export async function getMyTeacherSchools(userId: string) {
  const supabase = await createSupabaseServerClient();
  const { data } = await supabase
    .from("school_memberships")
    .select("school_id, schools(id, name, is_demo, archived_at)")
    .eq("user_id", userId)
    .eq("member_role", "teacher")
    .eq("status", "active");
  return (data ?? []).flatMap((row) =>
    row.schools && !row.schools.archived_at ? [{ id: row.schools.id, name: row.schools.name }] : [],
  );
}

export type ClassView = "active" | "archived";

/** Klassen der Lehrkraft mit Schülerzahlen und Anzahl freigeschalteter Produkte. */
export async function getMyClasses(userId: string, options: { view?: ClassView; query?: string } = {}) {
  const supabase = await createSupabaseServerClient();
  const { data: links } = await supabase.from("class_teachers").select("class_id").eq("teacher_id", userId);
  const ids = (links ?? []).map((l) => l.class_id);
  if (ids.length === 0) return [];
  let classQuery = supabase
    .from("classes")
    .select("id, name, grade_label, school_year, archived_at, school_id, schools(name)")
    .in("id", ids)
    .order("name");
  classQuery =
    options.view === "archived" ? classQuery.not("archived_at", "is", null) : classQuery.is("archived_at", null);
  const q = options.query?.trim();
  if (q) classQuery = classQuery.ilike("name", `%${q.replace(/[%_\\]/g, (c) => `\\${c}`)}%`);
  const [{ data: classes }, { data: memberships }, { data: products }] = await Promise.all([
    classQuery,
    supabase
      .from("class_memberships")
      .select("class_id, status")
      .in("class_id", ids)
      .in("status", ["pending", "active"]),
    supabase.from("license_class_assignments").select("class_id").in("class_id", ids).is("disabled_at", null),
  ]);
  return (classes ?? []).map((c) => ({
    id: c.id,
    name: c.name,
    gradeLabel: c.grade_label,
    schoolYear: c.school_year,
    schoolId: c.school_id,
    schoolName: c.schools?.name ?? "",
    archived: c.archived_at !== null,
    active: (memberships ?? []).filter((m) => m.class_id === c.id && m.status === "active").length,
    pending: (memberships ?? []).filter((m) => m.class_id === c.id && m.status === "pending").length,
    products: (products ?? []).filter((p) => p.class_id === c.id).length,
  }));
}

/** Stammdaten einer Klasse (null, wenn nicht sichtbar). */
export async function getClassBase(classId: string, userId: string) {
  const supabase = await createSupabaseServerClient();
  const { data: cls } = await supabase
    .from("classes")
    .select("id, name, grade_label, school_year, starts_on, ends_on, archived_at, school_id, schools(name)")
    .eq("id", classId)
    .maybeSingle();
  if (!cls) return null;
  const { data: teachers } = await supabase
    .from("class_teachers")
    .select("teacher_id, is_owner, profiles(display_name)")
    .eq("class_id", classId);
  return {
    id: cls.id,
    name: cls.name,
    gradeLabel: cls.grade_label ?? "",
    schoolYear: cls.school_year ?? "",
    startsOn: cls.starts_on ?? "",
    endsOn: cls.ends_on ?? "",
    archived: cls.archived_at !== null,
    schoolId: cls.school_id,
    schoolName: cls.schools?.name ?? "",
    isOwner: (teachers ?? []).some((t) => t.teacher_id === userId && t.is_owner),
    teachers: (teachers ?? []).map((t) => ({
      id: t.teacher_id,
      name: t.profiles?.display_name ?? "",
      isOwner: t.is_owner,
    })),
  };
}

/** Übersicht: Anfragen, aktiver Klassencode, Kennzahlen. */
export async function getClassOverview(classId: string) {
  const supabase = await createSupabaseServerClient();
  const [{ data: memberships }, { data: codes }, { data: products }] = await Promise.all([
    supabase
      .from("class_memberships")
      .select(
        "id, status, requested_at, student:profiles!class_memberships_student_id_fkey(id, display_name, username)",
      )
      .eq("class_id", classId)
      .in("status", ["pending", "active"])
      .order("requested_at"),
    supabase.rpc("list_class_join_codes", { p_class: classId }),
    supabase.from("license_class_assignments").select("id").eq("class_id", classId).is("disabled_at", null),
  ]);
  await io();
  const now = Date.now();
  const active = (codes ?? []).find(
    (c) => !c.revoked_at && new Date(c.expires_at).getTime() > now && c.use_count < c.max_uses,
  );
  const people = (memberships ?? []).map((m) => ({
    membershipId: m.id,
    status: m.status,
    studentId: m.student?.id ?? "",
    name: m.student?.display_name ?? m.student?.username ?? "",
    username: m.student?.username ?? "",
  }));
  return {
    pending: people.filter((p) => p.status === "pending"),
    activeCount: people.filter((p) => p.status === "active").length,
    productCount: (products ?? []).length,
    activeCode: active
      ? { id: active.code_id, expiresAt: active.expires_at, useCount: active.use_count, maxUses: active.max_uses }
      : null,
  };
}

export type AccessState = "active" | "code_open" | "no_access" | "disabled";

export type StudentRow = {
  membershipId: string;
  classId: string;
  className: string;
  studentId: string;
  name: string;
  username: string;
  joinedAt: string;
  accessState: AccessState;
  codeExpiresAt: string | null;
  /** Lernaktivität (Phase 5): Module abgeschlossen/gesamt über freigeschaltete Programme. */
  learning: { modulesCompleted: number; modulesTotal: number; lastActivityOn: string | null } | null;
};

/** Schülerliste (Stammdaten und Zugangsstatus; keine privaten Inhalte). */
export async function getStudents(classId?: string): Promise<StudentRow[]> {
  const supabase = await createSupabaseServerClient();
  const { data, error } = await supabase.rpc("list_students", classId ? { p_class: classId } : {});
  if (error) return [];
  // Lernaktivität je Klasse (nur Zählwerte und Datum – keine Antworten oder Notizen).
  const classIds = [...new Set((data ?? []).map((s) => s.class_id))];
  const overviews = await Promise.all(
    classIds.map((id) => supabase.rpc("class_learning_overview", { p_class: id }).then((r) => r.data ?? [])),
  );
  const learning = new Map<string, { modulesCompleted: number; modulesTotal: number; lastActivityOn: string | null }>();
  for (const row of overviews.flat()) {
    const prev = learning.get(row.student_id) ?? { modulesCompleted: 0, modulesTotal: 0, lastActivityOn: null };
    learning.set(row.student_id, {
      modulesCompleted: prev.modulesCompleted + row.modules_completed,
      modulesTotal: prev.modulesTotal + row.modules_total,
      lastActivityOn:
        row.last_activity_on && (!prev.lastActivityOn || row.last_activity_on > prev.lastActivityOn)
          ? row.last_activity_on
          : prev.lastActivityOn,
    });
  }
  return (data ?? []).map((s) => ({
    learning: learning.get(s.student_id) ?? null,
    membershipId: s.membership_id,
    classId: s.class_id,
    className: s.class_name,
    studentId: s.student_id,
    name: s.display_name ?? s.username ?? "",
    username: s.username ?? "",
    joinedAt: s.joined_at,
    accessState: s.access_state as AccessState,
    codeExpiresAt: s.code_expires_at,
  }));
}

/** Zielklassen zum Verschieben: eigene, aktive Klassen derselben Schule. */
export async function getMoveTargets(userId: string, schoolId: string, excludeClassId: string) {
  const classes = await getMyClasses(userId);
  return classes
    .filter((c) => c.schoolId === schoolId && c.id !== excludeClassId)
    .map((c) => ({ id: c.id, name: c.name }));
}

export type ClassProduct = {
  productId: string;
  productKey: string;
  title: Record<string, string>;
  /** Lizenz, die geschaltet wird: die freigeschaltete oder die beste verfügbare. */
  licenseId: string | null;
  holder: "school" | "user" | null;
  state: string | null;
  endsAt: string | null;
  maxSeats: number | null;
  seatsUsed: number;
  enabled: boolean;
  enabledAt: string | null;
};

const STATE_RANK: Record<string, number> = { active: 0, scheduled: 1, expired: 2, suspended: 3, revoked: 4 };

/** Produkte einer Klasse, je Produkt eine Zeile (Produktfreischaltung mit Schaltern). */
export async function getClassProducts(classId: string): Promise<ClassProduct[]> {
  const supabase = await createSupabaseServerClient();
  const [{ data: rows }, { data: products }] = await Promise.all([
    supabase.rpc("list_class_products", { p_class: classId }),
    supabase.from("products").select("id, key, title, sort_order").eq("is_published", true).order("sort_order"),
  ]);
  return (products ?? []).map((p) => {
    const candidates = (rows ?? []).filter((r) => r.product_id === p.id);
    const enabled = candidates.find((r) => r.enabled);
    const best =
      enabled ??
      [...candidates].sort(
        (a, b) => (STATE_RANK[a.state] ?? 9) - (STATE_RANK[b.state] ?? 9) || b.ends_at.localeCompare(a.ends_at),
      )[0];
    return {
      productId: p.id,
      productKey: p.key,
      title: p.title as Record<string, string>,
      licenseId: best?.license_id ?? null,
      holder: (best?.holder as "school" | "user" | undefined) ?? null,
      state: best?.state ?? null,
      endsAt: best?.ends_at ?? null,
      maxSeats: best?.max_seats ?? null,
      seatsUsed: best?.seats_used ?? 0,
      enabled: Boolean(enabled),
      enabledAt: enabled?.enabled_at ?? null,
    };
  });
}

export async function getClassImports(classId: string) {
  const supabase = await createSupabaseServerClient();
  const { data } = await supabase
    .from("student_imports")
    .select("id, source, total_rows, created_count, skipped_count, error_count, created_at")
    .eq("class_id", classId)
    .order("created_at", { ascending: false })
    .limit(10);
  return data ?? [];
}
