"use server";

import { refresh } from "next/cache";
import { requireRole, requireUser } from "@/lib/auth/session";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { toFieldErrors } from "@/lib/validation/auth";
import {
  createLicenseCodesSchema,
  createLicenseSchema,
  licenseCodeSchema,
  updateLicenseSchema,
  uuidSchema,
} from "@/lib/validation/school";
import { fail, type ActionState } from "@/features/auth/action-state";
import { isFullyConfigured, readLocale, readString } from "@/features/auth/server-utils";

function errorKey(code: string | undefined) {
  if (code === "42501") return "notAllowed";
  if (code === "RS409") return "seatsExhausted";
  if (code === "RS410") return "productAlreadyEnabled";
  if (code === "55000") return "notPossible";
  if (code === "22023") return "invalidInput";
  if (code === "23514") return "invalidHolder";
  if (code === "RS451") return "demoReadOnly";
  return "generic";
}

/** Produkt für eine Klasse freischalten oder deaktivieren (Schalter). */
export async function setClassProductAction(formData: FormData): Promise<ActionState> {
  const locale = readLocale(formData);
  await requireRole(locale, ["teacher", "admin"]);
  const classId = uuidSchema.safeParse(readString(formData, "classId"));
  const licenseId = uuidSchema.safeParse(readString(formData, "licenseId"));
  if (!classId.success || !licenseId.success) return fail("generic");
  const supabase = await createSupabaseServerClient();
  const { error } = await supabase.rpc("set_class_product", {
    p_class: classId.data,
    p_license: licenseId.data,
    p_enabled: readString(formData, "enabled") === "true",
  });
  if (error) return fail(errorKey(error.code));
  refresh();
  return { status: "success" };
}

/** Lizenz-/Aktivierungscode einlösen (Lehrkräfte, Eltern, private Teilnehmer:innen). */
export async function redeemLicenseCodeAction(_prev: ActionState, formData: FormData): Promise<ActionState> {
  const locale = readLocale(formData);
  const user = await requireUser(locale);
  const values = { code: readString(formData, "code") };
  if (!isFullyConfigured()) return fail("notConfigured", values);
  if (user.accountKind === "student") return fail("notAllowed", values);
  const parsed = licenseCodeSchema.safeParse(values.code);
  if (!parsed.success) return { status: "error", fieldErrors: { code: parsed.error.issues[0]!.message }, values };
  const supabase = await createSupabaseServerClient();
  const { data, error } = await supabase.rpc("redeem_license_code", { p_code: parsed.data });
  if (error) return fail("generic", values);
  const result = data as { ok: boolean; reason?: string; product_key?: string };
  if (!result.ok) {
    const map: Record<string, string> = { rate_limited: "rateLimited", not_allowed: "notAllowed" };
    return fail(map[result.reason ?? ""] ?? "codeInvalid", values);
  }
  refresh();
  return { status: "success", data: { productKey: result.product_key ?? "" } };
}

// ---------------------------------------------------------------------------
// Administration
// ---------------------------------------------------------------------------

export async function createLicenseAction(_prev: ActionState, formData: FormData): Promise<ActionState> {
  const locale = readLocale(formData);
  await requireRole(locale, ["admin"]);
  const values = Object.fromEntries(
    [
      "productId",
      "holderType",
      "schoolId",
      "userEmail",
      "startsOn",
      "durationMonths",
      "maxSeats",
      "purchaseReference",
      "notes",
    ].map((k) => [k, readString(formData, k)]),
  );
  const parsed = createLicenseSchema.safeParse(values);
  if (!parsed.success) return { status: "error", fieldErrors: toFieldErrors(parsed.error), values };
  const supabase = await createSupabaseServerClient();
  let userId: string | undefined;
  if (parsed.data.holderType === "user") {
    const { data: found, error } = await supabase.rpc("admin_find_user", { p_email: parsed.data.userEmail });
    if (error) return fail(errorKey(error.code), values);
    userId = found?.[0]?.id;
    if (!userId) return { status: "error", fieldErrors: { userEmail: "userNotFound" }, values };
  }
  const { error } = await supabase.rpc("admin_create_license", {
    p_product: parsed.data.productId,
    p_user: userId,
    p_school: parsed.data.holderType === "school" ? parsed.data.schoolId : undefined,
    p_starts_at: parsed.data.startsOn ? new Date(`${parsed.data.startsOn}T00:00:00Z`).toISOString() : undefined,
    p_duration_months: parsed.data.durationMonths,
    p_max_seats: parsed.data.maxSeats === "" ? undefined : parsed.data.maxSeats,
    p_purchase_reference: parsed.data.purchaseReference || undefined,
    p_notes: parsed.data.notes || undefined,
  });
  if (error) return fail(errorKey(error.code), values);
  refresh();
  return { status: "success", message: "licenseCreated" };
}

export type LicenseCodesState =
  | { status: "idle" }
  | { status: "error"; formError?: string; fieldErrors?: Record<string, string>; values?: Record<string, string> }
  | { status: "success"; codes: { licenseId: string; code: string; expiresAt: string }[] };

export async function createLicenseCodesAction(
  _prev: LicenseCodesState,
  formData: FormData,
): Promise<LicenseCodesState> {
  const locale = readLocale(formData);
  const user = await requireRole(locale, ["admin"]);
  const values = Object.fromEntries(
    ["productId", "count", "durationMonths", "validDays", "maxSeats", "purchaseReference"].map((k) => [
      k,
      readString(formData, k),
    ]),
  );
  const parsed = createLicenseCodesSchema.safeParse(values);
  if (!parsed.success) return { status: "error", fieldErrors: toFieldErrors(parsed.error), values };
  const supabase = await createSupabaseServerClient();
  const { data, error } = await supabase.rpc("admin_create_license_codes", {
    p_product: parsed.data.productId,
    p_count: parsed.data.count,
    p_duration_months: parsed.data.durationMonths,
    p_valid_days: parsed.data.validDays,
    p_max_seats: parsed.data.maxSeats === "" ? undefined : parsed.data.maxSeats,
    p_purchase_reference: parsed.data.purchaseReference || undefined,
    // Demo-Administration erzeugt nur Demo-Lizenzen.
    p_is_demo: user.isDemo,
  });
  if (error) return { status: "error", formError: errorKey(error.code), values };
  refresh();
  return {
    status: "success",
    codes: (data ?? []).map((c) => ({ licenseId: c.license_id, code: c.code, expiresAt: c.expires_at })),
  };
}

export async function updateLicenseAction(_prev: ActionState, formData: FormData): Promise<ActionState> {
  const locale = readLocale(formData);
  await requireRole(locale, ["admin"]);
  const values = Object.fromEntries(
    ["licenseId", "status", "endsOn", "maxSeats", "notes"].map((k) => [k, readString(formData, k)]),
  );
  const parsed = updateLicenseSchema.safeParse(values);
  if (!parsed.success) return { status: "error", fieldErrors: toFieldErrors(parsed.error), values };
  const supabase = await createSupabaseServerClient();
  const { error } = await supabase.rpc("admin_update_license", {
    p_license: parsed.data.licenseId,
    p_status: parsed.data.status,
    p_ends_at: new Date(`${parsed.data.endsOn}T23:59:59Z`).toISOString(),
    p_max_seats: (parsed.data.maxSeats === "" ? null : parsed.data.maxSeats) as number,
    p_notes: parsed.data.notes,
  });
  if (error) return fail(errorKey(error.code), values);
  refresh();
  return { status: "success", message: "saved", values };
}

export async function renewLicenseAction(formData: FormData): Promise<ActionState> {
  const locale = readLocale(formData);
  await requireRole(locale, ["admin"]);
  const licenseId = uuidSchema.safeParse(readString(formData, "licenseId"));
  const months = Number(readString(formData, "months") || "12");
  if (!licenseId.success || !Number.isInteger(months) || months < 1 || months > 60) return fail("generic");
  const supabase = await createSupabaseServerClient();
  const { error } = await supabase.rpc("admin_renew_license", { p_license: licenseId.data, p_months: months });
  if (error) return fail(errorKey(error.code));
  refresh();
  return { status: "success" };
}
