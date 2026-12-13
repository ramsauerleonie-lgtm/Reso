import "server-only";
import { io } from "next/cache";
import { createSupabaseServerClient } from "@/lib/supabase/server";

export type LicenseState = "pending" | "scheduled" | "active" | "expired" | "suspended" | "revoked";

export type LicenseRow = {
  id: string;
  productId: string;
  productKey: string;
  productTitle: Record<string, string>;
  holderType: "school" | "user" | "none";
  holderId: string | null;
  holderName: string;
  state: LicenseState;
  startsAt: string;
  endsAt: string;
  durationMonths: number;
  maxSeats: number | null;
  seatsUsed: number;
  source: string;
  purchaseReference: string | null;
  notes: string | null;
  isDemo: boolean;
  renewalCount: number;
  createdAt: string;
};

export function productTitle(title: Record<string, string> | null | undefined, locale: string) {
  return title?.[locale] ?? title?.de ?? "";
}

export async function getProducts(options: { includeDrafts?: boolean } = {}) {
  const supabase = await createSupabaseServerClient();
  let query = supabase
    .from("products")
    .select("id, key, title, is_published, audience, default_duration_months")
    .order("sort_order");
  if (!options.includeDrafts) query = query.eq("is_published", true);
  const { data } = await query;
  return (data ?? []).map((p) => ({
    id: p.id,
    key: p.key,
    title: p.title as Record<string, string>,
    published: p.is_published,
    audience: p.audience,
    defaultMonths: p.default_duration_months,
  }));
}

async function withHolders(rows: NonNullable<Awaited<ReturnType<typeof fetchOverview>>>): Promise<LicenseRow[]> {
  const supabase = await createSupabaseServerClient();
  const schoolIds = [...new Set(rows.flatMap((r) => (r.school_id ? [r.school_id] : [])))];
  const userIds = [...new Set(rows.flatMap((r) => (r.user_id ? [r.user_id] : [])))];
  const [{ data: schools }, { data: people }] = await Promise.all([
    schoolIds.length ? supabase.from("schools").select("id, name").in("id", schoolIds) : { data: [] },
    userIds.length ? supabase.from("profiles").select("id, display_name").in("id", userIds) : { data: [] },
  ]);
  return rows.map((r) => ({
    id: r.id!,
    productId: r.product_id!,
    productKey: r.product_key!,
    productTitle: (r.product_title ?? {}) as Record<string, string>,
    holderType: r.school_id ? "school" : r.user_id ? "user" : "none",
    holderId: r.school_id ?? r.user_id ?? null,
    holderName: r.school_id
      ? ((schools ?? []).find((s) => s.id === r.school_id)?.name ?? "")
      : r.user_id
        ? ((people ?? []).find((p) => p.id === r.user_id)?.display_name ?? "")
        : "",
    state: r.state as LicenseState,
    startsAt: r.starts_at!,
    endsAt: r.ends_at!,
    durationMonths: r.duration_months!,
    maxSeats: r.max_seats,
    seatsUsed: r.seats_used ?? 0,
    source: r.source!,
    purchaseReference: r.purchase_reference,
    notes: r.notes,
    isDemo: r.is_demo ?? false,
    renewalCount: r.renewal_count ?? 0,
    createdAt: r.created_at!,
  }));
}

async function fetchOverview(filter: { userId?: string; licenseId?: string; schoolId?: string } = {}) {
  const supabase = await createSupabaseServerClient();
  let query = supabase.from("license_overview").select("*").order("ends_at", { ascending: true }).limit(500);
  if (filter.userId) query = query.eq("user_id", filter.userId);
  if (filter.licenseId) query = query.eq("id", filter.licenseId);
  if (filter.schoolId) query = query.eq("school_id", filter.schoolId);
  const { data } = await query;
  return data ?? [];
}

/** Alle sichtbaren Lizenzen (Administration: alle; RLS begrenzt). */
export async function getLicenses(filter: { schoolId?: string } = {}) {
  return withHolders(await fetchOverview(filter));
}

/** Eigene Lizenzen der angemeldeten Person. */
export async function getMyLicenses(userId: string) {
  return withHolders(await fetchOverview({ userId }));
}

export async function getLicense(licenseId: string) {
  const [row] = await withHolders(await fetchOverview({ licenseId }));
  if (!row) return null;
  const supabase = await createSupabaseServerClient();
  const { data: assignments } = await supabase
    .from("license_class_assignments")
    .select("id, class_id, enabled_at, disabled_at, classes(name, schools(name))")
    .eq("license_id", licenseId)
    .order("enabled_at", { ascending: false });
  return {
    ...row,
    assignments: (assignments ?? []).map((a) => ({
      id: a.id,
      classId: a.class_id,
      className: a.classes?.name ?? null,
      schoolName: a.classes?.schools?.name ?? null,
      enabled: a.disabled_at === null,
      enabledAt: a.enabled_at,
    })),
  };
}

/** Prüft „aktiv und läuft in den nächsten 30 Tagen ab“ (Zeitpunkt der Anfrage). */
export async function expiringSoonPredicate() {
  await io();
  const soon = Date.now() + 30 * 24 * 3600 * 1000;
  return (r: LicenseRow) => r.state === "active" && new Date(r.endsAt).getTime() < soon;
}

/** Kennzahlen für die Lizenzübersicht (ohne personenbezogene Daten). */
export async function licenseStats(rows: LicenseRow[]) {
  const isExpiringSoon = await expiringSoonPredicate();
  const count = (s: LicenseState) => rows.filter((r) => r.state === s).length;
  return {
    total: rows.length,
    active: count("active"),
    pending: count("pending"),
    expired: count("expired"),
    inactive: count("suspended") + count("revoked"),
    expiringSoon: rows.filter(isExpiringSoon).length,
    seatsUsed: rows.filter((r) => r.state === "active").reduce((sum, r) => sum + r.seatsUsed, 0),
  };
}
