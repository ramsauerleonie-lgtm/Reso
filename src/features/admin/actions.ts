"use server";

import { refresh } from "next/cache";
import { z } from "zod";
import { requireRole } from "@/lib/auth/session";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { fail, type ActionState } from "@/features/auth/action-state";
import { readLocale, readString } from "@/features/auth/server-utils";
import { DB_ROLE_KEYS } from "@/lib/roles";
import { emailSchema, toFieldErrors } from "@/lib/validation/auth";
import { schoolFormSchema } from "@/lib/validation/school";

function schoolValues(formData: FormData) {
  return Object.fromEntries(
    ["name", "country", "city", "schoolType", "contactName", "contactEmail"].map((k) => [k, readString(formData, k)]),
  );
}

export async function createSchoolAction(_prev: ActionState, formData: FormData): Promise<ActionState> {
  const locale = readLocale(formData);
  await requireRole(locale, ["admin"]);
  const values = schoolValues(formData);
  const parsed = schoolFormSchema.safeParse(values);
  if (!parsed.success) return { status: "error", fieldErrors: toFieldErrors(parsed.error), values };

  const supabase = await createSupabaseServerClient();
  const { error } = await supabase.rpc("admin_create_school", {
    p_name: parsed.data.name,
    p_country: parsed.data.country || undefined,
    p_is_demo: formData.get("isDemo") === "on",
    p_city: parsed.data.city || undefined,
    p_school_type: parsed.data.schoolType || undefined,
    p_contact_name: parsed.data.contactName || undefined,
    p_contact_email: parsed.data.contactEmail || undefined,
  });
  if (error) return fail(error.code === "42501" ? "notAllowed" : "generic", values);
  refresh();
  return { status: "success", message: "schoolCreated" };
}

export async function updateSchoolAction(_prev: ActionState, formData: FormData): Promise<ActionState> {
  const locale = readLocale(formData);
  await requireRole(locale, ["admin"]);
  const schoolId = z.uuid().safeParse(readString(formData, "schoolId"));
  const values = schoolValues(formData);
  if (!schoolId.success) return fail("generic", values);
  const parsed = schoolFormSchema.safeParse(values);
  if (!parsed.success) return { status: "error", fieldErrors: toFieldErrors(parsed.error), values };
  const supabase = await createSupabaseServerClient();
  const { error } = await supabase.rpc("update_school", {
    p_school: schoolId.data,
    p_name: parsed.data.name,
    p_country: parsed.data.country,
    p_city: parsed.data.city,
    p_school_type: parsed.data.schoolType,
    p_contact_name: parsed.data.contactName,
    p_contact_email: parsed.data.contactEmail,
    p_archived: formData.get("archived") === "on",
  });
  if (error) return fail(error.code === "42501" ? "notAllowed" : "generic", values);
  refresh();
  return { status: "success", message: "saved", values };
}

const invitationSchema = z.object({
  role: z.enum(DB_ROLE_KEYS.filter((key) => key !== "student") as [string, ...string[]]),
  schoolId: z.union([z.uuid(), z.literal("")]),
  email: z.union([emailSchema, z.literal("")]),
  validDays: z.coerce.number().int().min(1).max(30),
});

export async function createInvitationAction(_prev: ActionState, formData: FormData): Promise<ActionState> {
  const locale = readLocale(formData);
  await requireRole(locale, ["admin"]);
  const values = {
    role: readString(formData, "role"),
    schoolId: readString(formData, "schoolId"),
    email: readString(formData, "email"),
    validDays: readString(formData, "validDays") || "14",
  };
  const parsed = invitationSchema.safeParse(values);
  if (!parsed.success) return { status: "error", fieldErrors: toFieldErrors(parsed.error), values };

  const supabase = await createSupabaseServerClient();
  const { data, error } = await supabase.rpc("create_invitation", {
    p_role: parsed.data.role,
    p_school: parsed.data.schoolId || undefined,
    p_valid_days: parsed.data.validDays,
    p_max_uses: 1,
    p_email: parsed.data.email || undefined,
  });
  const row = data?.[0];
  if (error || !row) return fail(error?.code === "42501" ? "notAllowed" : "generic", values);
  return { status: "success", data: { code: row.code, expiresAt: row.expires_at }, values };
}
