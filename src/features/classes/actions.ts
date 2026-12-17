"use server";

import { refresh } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import { getSiteUrl } from "@/lib/env";
import { qrDataUrl } from "@/lib/qr/qr";
import { classFormSchema, createClassSchema, transferClassSchema } from "@/lib/validation/school";
import { requireRole } from "@/lib/auth/session";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { fail, type ActionState } from "@/features/auth/action-state";
import { readLocale, readString } from "@/features/auth/server-utils";
import { toFieldErrors } from "@/lib/validation/auth";

const uuid = z.guid();

function errorKey(code: string | undefined) {
  if (code === "42501") return "notAllowed";
  if (code === "55000") return "notPossible";
  if (code === "22023") return "confirmMismatch";
  if (code === "RS451") return "demoReadOnly";
  return "generic";
}

/** Klasse anlegen und sofort einen Klassencode (7 Tage) samt QR-Code erzeugen. */
export async function createClassAction(_prev: ActionState, formData: FormData): Promise<ActionState> {
  const locale = readLocale(formData);
  await requireRole(locale, ["teacher", "admin"]);
  const values = {
    schoolId: readString(formData, "schoolId"),
    name: readString(formData, "name"),
    gradeLabel: readString(formData, "gradeLabel"),
    schoolYear: readString(formData, "schoolYear"),
    startsOn: readString(formData, "startsOn"),
    endsOn: readString(formData, "endsOn"),
  };
  const parsed = createClassSchema.safeParse(values);
  if (!parsed.success) return { status: "error", fieldErrors: toFieldErrors(parsed.error), values };

  const supabase = await createSupabaseServerClient();
  const { data: classId, error } = await supabase.rpc("create_class", {
    p_school: parsed.data.schoolId,
    p_name: parsed.data.name,
    p_grade_label: parsed.data.gradeLabel || undefined,
    p_school_year: parsed.data.schoolYear || undefined,
    p_starts_on: parsed.data.startsOn || undefined,
    p_ends_on: parsed.data.endsOn || undefined,
  });
  if (error || !classId) return fail(errorKey(error?.code), values);

  const { data: codes } = await supabase.rpc("create_class_join_code", {
    p_class: classId,
    p_valid_hours: 168,
    p_max_uses: 40,
  });
  const code = codes?.[0];
  refresh();
  if (!code) return { status: "success", data: { classId, className: parsed.data.name } };
  const joinUrl = `${getSiteUrl()}/${locale}/join?code=${code.code}`;
  return {
    status: "success",
    data: {
      classId,
      className: parsed.data.name,
      code: code.code,
      expiresAt: code.expires_at,
      qr: await qrDataUrl(joinUrl),
    },
  };
}

export async function updateClassAction(_prev: ActionState, formData: FormData): Promise<ActionState> {
  const locale = readLocale(formData);
  await requireRole(locale, ["teacher", "admin"]);
  const classId = uuid.safeParse(readString(formData, "classId"));
  const values = {
    name: readString(formData, "name"),
    gradeLabel: readString(formData, "gradeLabel"),
    schoolYear: readString(formData, "schoolYear"),
    startsOn: readString(formData, "startsOn"),
    endsOn: readString(formData, "endsOn"),
  };
  if (!classId.success) return fail("generic", values);
  const parsed = classFormSchema.safeParse(values);
  if (!parsed.success) return { status: "error", fieldErrors: toFieldErrors(parsed.error), values };
  const supabase = await createSupabaseServerClient();
  const { error } = await supabase.rpc("update_class", {
    p_class: classId.data,
    p_name: parsed.data.name,
    p_grade_label: parsed.data.gradeLabel,
    p_school_year: parsed.data.schoolYear,
    p_starts_on: (parsed.data.startsOn || null) as string,
    p_ends_on: (parsed.data.endsOn || null) as string,
  });
  if (error) return fail(errorKey(error.code), values);
  refresh();
  return { status: "success", message: "saved", values };
}

export async function setClassArchivedAction(formData: FormData): Promise<ActionState> {
  const locale = readLocale(formData);
  await requireRole(locale, ["teacher", "admin"]);
  const classId = uuid.safeParse(readString(formData, "classId"));
  if (!classId.success) return fail("generic");
  const supabase = await createSupabaseServerClient();
  const { error } = await supabase.rpc("set_class_archived", {
    p_class: classId.data,
    p_archived: readString(formData, "archived") === "true",
  });
  if (error) return fail(errorKey(error.code));
  refresh();
  return { status: "success" };
}

export async function transferClassAction(_prev: ActionState, formData: FormData): Promise<ActionState> {
  const locale = readLocale(formData);
  await requireRole(locale, ["teacher", "admin"]);
  const classId = uuid.safeParse(readString(formData, "classId"));
  const values = { name: readString(formData, "name"), schoolYear: readString(formData, "schoolYear") };
  if (!classId.success) return fail("generic", values);
  const parsed = transferClassSchema.safeParse(values);
  if (!parsed.success) return { status: "error", fieldErrors: toFieldErrors(parsed.error), values };
  const supabase = await createSupabaseServerClient();
  const { data, error } = await supabase.rpc("transfer_class", {
    p_class: classId.data,
    p_name: parsed.data.name,
    p_school_year: parsed.data.schoolYear,
  });
  if (error || !data) return fail(errorKey(error?.code), values);
  redirect(`/${locale}/teach/classes/${data}`);
}

export async function deleteClassAction(_prev: ActionState, formData: FormData): Promise<ActionState> {
  const locale = readLocale(formData);
  await requireRole(locale, ["teacher", "admin"]);
  const classId = uuid.safeParse(readString(formData, "classId"));
  const values = { confirmName: readString(formData, "confirmName") };
  if (!classId.success) return fail("generic", values);
  const supabase = await createSupabaseServerClient();
  const { error } = await supabase.rpc("delete_class", { p_class: classId.data, p_confirm_name: values.confirmName });
  if (error?.code === "22023") return { status: "error", fieldErrors: { confirmName: "confirmMismatch" }, values };
  if (error) return fail(errorKey(error.code), values);
  redirect(`/${locale}/teach/classes?view=archived`);
}

/** Neuen Klassencode erzeugen – der Klartext wird nur dieses eine Mal angezeigt. */
export async function createJoinCodeAction(_prev: ActionState, formData: FormData): Promise<ActionState> {
  const locale = readLocale(formData);
  await requireRole(locale, ["teacher", "admin"]);
  const classId = uuid.safeParse(readString(formData, "classId"));
  const validHours = z.coerce
    .number()
    .int()
    .min(1)
    .max(720)
    .safeParse(readString(formData, "validHours") || "168");
  if (!classId.success || !validHours.success) return fail("generic");

  const supabase = await createSupabaseServerClient();
  const { data, error } = await supabase.rpc("create_class_join_code", {
    p_class: classId.data,
    p_valid_hours: validHours.data,
    p_max_uses: 40,
  });
  const row = data?.[0];
  if (error || !row) return fail(errorKey(error?.code));
  refresh();
  const qr = await qrDataUrl(`${getSiteUrl()}/${locale}/join?code=${row.code}`);
  return { status: "success", data: { code: row.code, expiresAt: row.expires_at, qr } };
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

export async function decideJoinRequestAction(formData: FormData): Promise<ActionState> {
  const locale = readLocale(formData);
  await requireRole(locale, ["teacher", "admin"]);
  const membershipId = uuid.safeParse(readString(formData, "membershipId"));
  const decision = z.enum(["approve", "reject"]).safeParse(readString(formData, "decision"));
  if (!membershipId.success || !decision.success) return fail("generic");
  const supabase = await createSupabaseServerClient();
  const { error } = await supabase.rpc("decide_join_request", {
    p_membership: membershipId.data,
    p_approve: decision.data === "approve",
  });
  if (error) return fail(error.code === "RS409" ? "seatsExhausted" : errorKey(error.code));
  refresh();
  return { status: "success" };
}

/** Einmalcode für eine:n Schüler:in (neues Gerät / PIN vergessen) oder für Eltern. */
export async function createStudentCodeAction(_prev: ActionState, formData: FormData): Promise<ActionState> {
  const locale = readLocale(formData);
  await requireRole(locale, ["teacher", "admin"]);
  const studentId = uuid.safeParse(readString(formData, "studentId"));
  const kind = z.enum(["student_access", "parent_link"]).safeParse(readString(formData, "kind"));
  if (!studentId.success || !kind.success) return fail("generic");

  const supabase = await createSupabaseServerClient();
  const { data, error } =
    kind.data === "student_access"
      ? await supabase.rpc("create_student_access_code", { p_student: studentId.data })
      : await supabase.rpc("create_parent_link_code", { p_student: studentId.data });
  const row = data?.[0];
  if (error || !row) return fail(errorKey(error?.code));
  return { status: "success", data: { code: row.code, expiresAt: row.expires_at, kind: kind.data } };
}
