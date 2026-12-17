"use server";

import { refresh } from "next/cache";
import { z } from "zod";
import { requireRole } from "@/lib/auth/session";
import { createSupabaseAdminClient } from "@/lib/supabase/admin";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { toFieldErrors } from "@/lib/validation/auth";
import { importRequestSchema, newStudentSchema, uuidSchema, type ImportRequest } from "@/lib/validation/school";
import { routing, type AppLocale } from "@/i18n/routing";
import { fail, type ActionState } from "@/features/auth/action-state";
import { checkRateLimits, isFullyConfigured, limitError, readLocale, readString } from "@/features/auth/server-utils";
import { createStudents, type CreatedStudent, type FailedRow } from "./create-students";

const IMPORT_LIMIT = { bucket: "student_create", max: 600, windowSeconds: 3600 } as const;

export type StudentsResultState =
  | { status: "idle" }
  | { status: "error"; formError: string }
  | { status: "success"; created: CreatedStudent[]; failed: FailedRow[] };

function errorKey(code: string | undefined) {
  if (code === "42501") return "notAllowed";
  if (code === "RS409") return "seatsExhausted";
  if (code === "55000") return "notPossible";
  if (code === "RS451") return "demoReadOnly";
  return "generic";
}

/** Eine:n Schüler:in anlegen; liefert den Einmalcode für den ersten Zugang. */
export async function addStudentAction(_prev: ActionState, formData: FormData): Promise<ActionState> {
  const locale = readLocale(formData);
  const user = await requireRole(locale, ["teacher", "admin"]);
  const values = { displayName: readString(formData, "displayName"), username: readString(formData, "username") };
  if (!isFullyConfigured()) return fail("notConfigured", values);
  const classId = uuidSchema.safeParse(readString(formData, "classId"));
  const parsed = newStudentSchema.safeParse(values);
  if (!classId.success) return fail("generic", values);
  if (!parsed.success) return { status: "error", fieldErrors: toFieldErrors(parsed.error), values };

  const limited = limitError(await checkRateLimits({ ...IMPORT_LIMIT, subject: user.id }));
  if (limited) return fail(limited, values);

  const result = await createStudents(user.id, locale, {
    classId: classId.data,
    rows: [{ row: 1, displayName: parsed.data.displayName, username: parsed.data.username }],
  });
  if (!result.ok) return fail(result.error, values);
  const failure = result.failed[0];
  if (failure?.code === "usernameTaken") return { status: "error", fieldErrors: { username: "usernameTaken" }, values };
  if (failure) return fail(failure.code === "seatsExhausted" ? "seatsExhausted" : "generic", values);
  const student = result.created[0]!;
  await createSupabaseServerClient().then((s) =>
    s.rpc("log_student_import", {
      p_class: classId.data,
      p_source: "manual",
      p_total: 1,
      p_created: 1,
      p_skipped: 0,
      p_errors: 0,
    }),
  );
  refresh();
  return {
    status: "success",
    data: {
      displayName: student.displayName,
      username: student.username,
      code: student.code ?? "",
      expiresAt: student.expiresAt ?? "",
    },
  };
}

/** Import bestätigen: Zeilen aus der geprüften Vorschau anlegen und protokollieren. */
export async function importStudentsAction(locale: AppLocale, input: ImportRequest): Promise<StudentsResultState> {
  const safeLocale = routing.locales.includes(locale) ? locale : routing.defaultLocale;
  const user = await requireRole(safeLocale, ["teacher", "admin"]);
  if (!isFullyConfigured()) return { status: "error", formError: "notConfigured" };
  const parsed = importRequestSchema.safeParse(input);
  if (!parsed.success) return { status: "error", formError: "importInvalid" };

  const limited = limitError(
    await checkRateLimits(
      { ...IMPORT_LIMIT, subject: user.id },
      {
        bucket: "student_import",
        subject: user.id,
        max: 20,
        windowSeconds: 3600,
      },
    ),
  );
  if (limited) return { status: "error", formError: limited };

  const result = await createStudents(user.id, safeLocale, parsed.data);
  if (!result.ok) return { status: "error", formError: result.error };

  const details = [...parsed.data.skipped, ...result.failed].slice(0, 300);
  const supabase = await createSupabaseServerClient();
  await supabase.rpc("log_student_import", {
    p_class: parsed.data.classId,
    p_source: parsed.data.source,
    p_total: parsed.data.rows.length + parsed.data.skipped.length,
    p_created: result.created.length,
    p_skipped: parsed.data.skipped.length,
    p_errors: result.failed.length,
    p_details: details,
  });
  refresh();
  return { status: "success", created: result.created, failed: result.failed };
}

/** Einmalcodes für mehrere Schüler:innen einer Klasse (Zugang neu ausstellen). */
export async function batchAccessCodesAction(
  locale: AppLocale,
  classId: string,
  studentIds: string[],
): Promise<
  | { status: "error"; formError: string }
  | { status: "success"; codes: { studentId: string; code: string; expiresAt: string }[] }
> {
  await requireRole(routing.locales.includes(locale) ? locale : routing.defaultLocale, ["teacher", "admin"]);
  const parsed = z.object({ classId: uuidSchema, studentIds: z.array(uuidSchema).min(1).max(500) }).safeParse({
    classId,
    studentIds,
  });
  if (!parsed.success) return { status: "error", formError: "generic" };
  const supabase = await createSupabaseServerClient();
  const { data, error } = await supabase.rpc("create_student_access_codes", {
    p_class: parsed.data.classId,
    p_students: parsed.data.studentIds,
  });
  if (error) return { status: "error", formError: errorKey(error.code) };
  refresh();
  return {
    status: "success",
    codes: (data ?? []).map((c) => ({ studentId: c.student_id, code: c.code, expiresAt: c.expires_at })),
  };
}

/** Zugang sperren oder wieder freigeben (Datenbank + Supabase-Auth-Sperre). */
export async function setStudentAccessAction(formData: FormData): Promise<ActionState> {
  const locale = readLocale(formData);
  await requireRole(locale, ["teacher", "admin"]);
  const studentId = uuidSchema.safeParse(readString(formData, "studentId"));
  const enabled = readString(formData, "enabled") === "true";
  if (!studentId.success) return fail("generic");
  const supabase = await createSupabaseServerClient();
  const { error } = await supabase.rpc("set_student_access", { p_student: studentId.data, p_enabled: enabled });
  if (error) return fail(errorKey(error.code));
  if (isFullyConfigured()) {
    // Sitzungen gesperrter Konten werden nicht mehr verlängert; Anmeldung schlägt fehl.
    const admin = createSupabaseAdminClient();
    const banned = await admin.auth.admin.updateUserById(studentId.data, {
      ban_duration: enabled ? "none" : "876000h",
    });
    if (banned.error) console.error("auth ban update failed", banned.error.code);
  }
  refresh();
  return { status: "success" };
}

export async function moveStudentAction(formData: FormData): Promise<ActionState> {
  const locale = readLocale(formData);
  await requireRole(locale, ["teacher", "admin"]);
  const membershipId = uuidSchema.safeParse(readString(formData, "membershipId"));
  const target = uuidSchema.safeParse(readString(formData, "targetClassId"));
  if (!membershipId.success || !target.success) return fail("generic");
  const supabase = await createSupabaseServerClient();
  const { error } = await supabase.rpc("move_student", {
    p_membership: membershipId.data,
    p_target_class: target.data,
  });
  if (error) return fail(errorKey(error.code));
  refresh();
  return { status: "success" };
}

export async function removeStudentAction(formData: FormData): Promise<ActionState> {
  const locale = readLocale(formData);
  await requireRole(locale, ["teacher", "admin"]);
  const membershipId = uuidSchema.safeParse(readString(formData, "membershipId"));
  if (!membershipId.success) return fail("generic");
  const supabase = await createSupabaseServerClient();
  const { error } = await supabase.rpc("remove_student_from_class", { p_membership: membershipId.data });
  if (error) return fail(errorKey(error.code));
  refresh();
  return { status: "success" };
}
