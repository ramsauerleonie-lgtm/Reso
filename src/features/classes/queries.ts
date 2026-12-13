import "server-only";
import { io } from "next/cache";
import { createSupabaseServerClient } from "@/lib/supabase/server";

/** Schulen, in denen die Person als Lehrkraft aktiv ist (RLS: eigene Mitgliedschaften). */
export async function getMyTeacherSchools(userId: string) {
  const supabase = await createSupabaseServerClient();
  const { data } = await supabase
    .from("school_memberships")
    .select("school_id, schools(id, name, is_demo)")
    .eq("user_id", userId)
    .eq("member_role", "teacher")
    .eq("status", "active");
  return (data ?? []).flatMap((row) => (row.schools ? [{ id: row.schools.id, name: row.schools.name }] : []));
}

/** Klassen der Lehrkraft mit Anzahl aktiver und angefragter Mitgliedschaften. */
export async function getMyClasses(userId: string) {
  const supabase = await createSupabaseServerClient();
  const { data: links } = await supabase.from("class_teachers").select("class_id").eq("teacher_id", userId);
  const ids = (links ?? []).map((l) => l.class_id);
  if (ids.length === 0) return [];
  const [{ data: classes }, { data: memberships }] = await Promise.all([
    supabase
      .from("classes")
      .select("id, name, grade_label, school_year, archived_at, schools(name)")
      .in("id", ids)
      .is("archived_at", null)
      .order("name"),
    supabase.from("class_memberships").select("class_id, status").in("class_id", ids).in("status", ["pending", "active"]),
  ]);
  return (classes ?? []).map((c) => ({
    id: c.id,
    name: c.name,
    gradeLabel: c.grade_label,
    schoolYear: c.school_year,
    schoolName: c.schools?.name ?? "",
    active: (memberships ?? []).filter((m) => m.class_id === c.id && m.status === "active").length,
    pending: (memberships ?? []).filter((m) => m.class_id === c.id && m.status === "pending").length,
  }));
}

export async function getClassDetail(classId: string) {
  const supabase = await createSupabaseServerClient();
  const { data: cls } = await supabase
    .from("classes")
    .select("id, name, grade_label, school_year, schools(name)")
    .eq("id", classId)
    .maybeSingle();
  if (!cls) return null;
  const [{ data: memberships }, { data: codes }] = await Promise.all([
    supabase
      .from("class_memberships")
      .select("id, status, requested_at, student:profiles!class_memberships_student_id_fkey(id, display_name, username)")
      .eq("class_id", classId)
      .in("status", ["pending", "active"])
      .order("requested_at"),
    supabase.rpc("list_class_join_codes", { p_class: classId }),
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
    id: cls.id,
    name: cls.name,
    schoolName: cls.schools?.name ?? "",
    pending: people.filter((p) => p.status === "pending"),
    students: people.filter((p) => p.status === "active"),
    activeCode: active
      ? { id: active.code_id, expiresAt: active.expires_at, useCount: active.use_count, maxUses: active.max_uses }
      : null,
  };
}
