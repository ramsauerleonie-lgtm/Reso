"use server";

import { refresh } from "next/cache";
import { z } from "zod";
import { requireRole } from "@/lib/auth/session";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { fail, type ActionState } from "@/features/auth/action-state";
import { readLocale, readString } from "@/features/auth/server-utils";
import { toFieldErrors } from "@/lib/validation/auth";

const uuid = z.uuid();

const createClassSchema = z.object({
  schoolId: uuid,
  name: z.string().trim().min(1, "required").max(60, "tooLong"),
  gradeLabel: z.string().trim().max(20, "tooLong"),
  schoolYear: z
    .string()
    .trim()
    .regex(/^(\d{4}\/\d{2})?$/, "schoolYearFormat"),
});

export async function createClassAction(_prev: ActionState, formData: FormData): Promise<ActionState> {
  const locale = readLocale(formData);
  await requireRole(locale, ["teacher", "admin"]);
  const values = {
    schoolId: readString(formData, "schoolId"),
    name: readString(formData, "name"),
    gradeLabel: readString(formData, "gradeLabel"),
    schoolYear: readString(formData, "schoolYear"),
  };
  const parsed = createClassSchema.safeParse(values);
  if (!parsed.success) return { status: "error", fieldErrors: toFieldErrors(parsed.error), values };

  const supabase = await createSupabaseServerClient();
  const { error } = await supabase.rpc("create_class", {
    p_school: parsed.data.schoolId,
    p_name: parsed.data.name,
    p_grade_label: parsed.data.gradeLabel || undefined,
    p_school_year: parsed.data.schoolYear || undefined,
  });
  if (error) return fail(error.code === "42501" ? "notAllowed" : "generic", values);
  refresh();
  return { status: "success", message: "classCreated" };
}

/** Neuen Klassencode erzeugen – der Klartext wird nur dieses eine Mal angezeigt. */
export async function createJoinCodeAction(_prev: ActionState, formData: FormData): Promise<ActionState> {
  const locale = readLocale(formData);
  await requireRole(locale, ["teacher", "admin"]);
  const classId = uuid.safeParse(readString(formData, "classId"));
  const validHours = z.coerce.number().int().min(1).max(720).safeParse(readString(formData, "validHours") || "168");
  if (!classId.success || !validHours.success) return fail("generic");

  const supabase = await createSupabaseServerClient();
  const { data, error } = await supabase.rpc("create_class_join_code", {
    p_class: classId.data,
    p_valid_hours: validHours.data,
    p_max_uses: 40,
  });
  const row = data?.[0];
  if (error || !row) return fail(error?.code === "42501" ? "notAllowed" : "generic");
  refresh();
  return { status: "success", data: { code: row.code, expiresAt: row.expires_at } };
}

export async function revokeCodeAction(formData: FormData): Promise<void> {
  const locale = readLocale(formData);
  await requireRole(locale, ["teacher", "admin"]);
  const codeId = uuid.safeParse(readString(formData, "codeId"));
  if (!codeId.success) return;
  const supabase = await createSupabaseServerClient();
  await supabase.rpc("revoke_access_code", { p_code_id: codeId.data });
  refresh();
}

export async function decideJoinRequestAction(formData: FormData): Promise<void> {
  const locale = readLocale(formData);
  await requireRole(locale, ["teacher", "admin"]);
  const membershipId = uuid.safeParse(readString(formData, "membershipId"));
  const decision = z.enum(["approve", "reject"]).safeParse(readString(formData, "decision"));
  if (!membershipId.success || !decision.success) return;
  const supabase = await createSupabaseServerClient();
  await supabase.rpc("decide_join_request", {
    p_membership: membershipId.data,
    p_approve: decision.data === "approve",
  });
  refresh();
}

/** Einmalcode für eine:n Schüler:in (neues Gerät / PIN vergessen) oder für Eltern. */
export async function createStudentCodeAction(_prev: ActionState, formData: FormData): Promise<ActionState> {
  const locale = readLocale(formData);
  await requireRole(locale, ["teacher"]);
  const studentId = uuid.safeParse(readString(formData, "studentId"));
  const kind = z.enum(["student_access", "parent_link"]).safeParse(readString(formData, "kind"));
  if (!studentId.success || !kind.success) return fail("generic");

  const supabase = await createSupabaseServerClient();
  const { data, error } =
    kind.data === "student_access"
      ? await supabase.rpc("create_student_access_code", { p_student: studentId.data })
      : await supabase.rpc("create_parent_link_code", { p_student: studentId.data });
  const row = data?.[0];
  if (error || !row) return fail(error?.code === "42501" ? "notAllowed" : "generic");
  return { status: "success", data: { code: row.code, expiresAt: row.expires_at, kind: kind.data } };
}
