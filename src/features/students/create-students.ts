import "server-only";
import { randomBytes } from "node:crypto";
import { studentEmail } from "@/lib/auth/student-credentials";
import { createSupabaseAdminClient } from "@/lib/supabase/admin";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import type { ImportRequest } from "@/lib/validation/school";
import { suggestUsername } from "./import-utils";

export type CreatedStudent = {
  row: number;
  studentId: string;
  displayName: string;
  username: string;
  code: string | null;
  expiresAt: string | null;
};
export type FailedRow = { row: number; code: string };
export type CreateStudentsResult =
  | { ok: true; created: CreatedStudent[]; failed: FailedRow[] }
  | { ok: false; error: "notAllowed" | "generic" | "seatsExhausted" };

const CONCURRENCY = 4;

/**
 * Legt Schülerkonten an, die eine Lehrkraft verwaltet:
 * 1. Berechtigung über RLS-geschützte RPC prüfen (als angemeldete Lehrkraft).
 * 2. Konto mit unbekanntem Zufallspasswort anlegen (Service-Rolle, serverseitig).
 * 3. Aufnahme in die Klasse als Lehrkraft (RPC prüft: selbst angelegt, neu, Klasse).
 * 4. Einmalcodes für den ersten Zugang erzeugen (Klartext nur in dieser Antwort).
 * Bei Fehlern wird das gerade angelegte Konto wieder gelöscht.
 */
export async function createStudents(
  teacherId: string,
  locale: string,
  input: Pick<ImportRequest, "classId" | "rows">,
): Promise<CreateStudentsResult> {
  const supabase = await createSupabaseServerClient();
  const { data: allowed } = await supabase.rpc("can_add_students", { p_class: input.classId });
  const permission = allowed as { ok: boolean; is_demo?: boolean } | null;
  if (!permission?.ok) return { ok: false, error: "notAllowed" };

  const admin = createSupabaseAdminClient();
  const requested = input.rows.map((r) => r.username).filter(Boolean);
  const { data: taken } = requested.length
    ? await admin.from("profiles").select("username").in("username", requested)
    : { data: [] as { username: string | null }[] };
  const takenSet = new Set((taken ?? []).map((t) => t.username));

  const created: CreatedStudent[] = [];
  const failed: FailedRow[] = [];
  let seatsExhausted = false;

  async function createOne(row: ImportRequest["rows"][number]) {
    if (seatsExhausted) {
      failed.push({ row: row.row, code: "seatsExhausted" });
      return;
    }
    if (row.username && takenSet.has(row.username)) {
      failed.push({ row: row.row, code: "usernameTaken" });
      return;
    }
    // Ohne Wunschnamen: bis zu 5 Versuche mit Zufallsziffern.
    for (let attempt = 0; attempt < 5; attempt++) {
      const username = row.username || suggestUsername(row.displayName);
      const result = await admin.auth.admin.createUser({
        email: studentEmail(username),
        password: randomBytes(32).toString("base64url"),
        email_confirm: true,
        app_metadata: {
          account_kind: "student",
          username,
          is_demo: permission!.is_demo === true,
          created_by: teacherId,
        },
        user_metadata: { display_name: row.displayName, locale },
      });
      if (result.error || !result.data.user) {
        const conflict = result.error?.code === "email_exists" || result.error?.status === 422;
        if (conflict && !row.username) continue;
        failed.push({ row: row.row, code: conflict ? "usernameTaken" : "generic" });
        if (!conflict) console.error("student creation failed", result.error?.code);
        return;
      }
      const studentId = result.data.user.id;
      const enrolled = await supabase.rpc("enroll_created_student", { p_class: input.classId, p_student: studentId });
      if (enrolled.error) {
        await admin.auth.admin.deleteUser(studentId);
        if (enrolled.error.code === "RS409") seatsExhausted = true;
        failed.push({ row: row.row, code: enrolled.error.code === "RS409" ? "seatsExhausted" : "generic" });
        return;
      }
      created.push({ row: row.row, studentId, displayName: row.displayName, username, code: null, expiresAt: null });
      return;
    }
    failed.push({ row: row.row, code: "usernameTaken" });
  }

  const queue = [...input.rows];
  await Promise.all(
    Array.from({ length: Math.min(CONCURRENCY, queue.length) }, async () => {
      for (let next = queue.shift(); next; next = queue.shift()) await createOne(next);
    }),
  );

  if (created.length > 0) {
    const { data: codes, error } = await supabase.rpc("create_student_access_codes", {
      p_class: input.classId,
      p_students: created.map((c) => c.studentId),
    });
    if (error) console.error("access code batch failed", error.code);
    for (const c of codes ?? []) {
      const target = created.find((s) => s.studentId === c.student_id);
      if (target) {
        target.code = c.code;
        target.expiresAt = c.expires_at;
      }
    }
  }
  created.sort((a, b) => a.row - b.row);
  failed.sort((a, b) => a.row - b.row);
  if (created.length === 0 && seatsExhausted) return { ok: false, error: "seatsExhausted" };
  return { ok: true, created, failed };
}
