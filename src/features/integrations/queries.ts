import "server-only";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { PURCHASE_STATUSES } from "./schemas";

export type IntegrationProduct = {
  id: string;
  key: string;
  title: Record<string, string>;
  productRef: string | null;
  published: boolean;
};

export async function getIntegrationProducts(): Promise<IntegrationProduct[]> {
  const supabase = await createSupabaseServerClient();
  const { data } = await supabase.rpc("integration_products");
  return (data ?? []).map((p) => ({
    id: p.id,
    key: p.key,
    title: (p.title ?? {}) as Record<string, string>,
    productRef: p.product_ref,
    published: p.is_published,
  }));
}

export type PurchaseLogRow = {
  id: string;
  provider: string;
  externalId: string;
  eventType: string;
  productRef: string;
  productKey: string | null;
  purchaseRef: string;
  /** Maskiert (z. B. „k***@example.test“), nur solange noch nicht zugeordnet. */
  buyer: string | null;
  status: string;
  error: string | null;
  attempts: number;
  receivedAt: string;
  processedAt: string | null;
};

export function parseStatus(value: string | undefined): (typeof PURCHASE_STATUSES)[number] | null {
  return (PURCHASE_STATUSES as readonly string[]).includes(value ?? "")
    ? (value as (typeof PURCHASE_STATUSES)[number])
    : null;
}

export async function getPurchaseLog(status: string | null): Promise<PurchaseLogRow[]> {
  const supabase = await createSupabaseServerClient();
  const { data } = await supabase.rpc("purchase_event_log", status ? { p_status: status } : {});
  return (data ?? []).map((e) => ({
    id: e.id,
    provider: e.provider,
    externalId: e.external_id,
    eventType: e.event_type,
    productRef: e.product_ref,
    productKey: e.product_key,
    purchaseRef: e.purchase_ref,
    buyer: e.buyer,
    status: e.status,
    error: e.error,
    attempts: e.attempts,
    receivedAt: e.received_at,
    processedAt: e.processed_at,
  }));
}

export type AiFlag = {
  type: "post" | "comment";
  id: string;
  postId: string | null;
  groupId: string | null;
  body: string;
  categories: string[];
  flaggedAt: string;
};

/** KI-Hinweise zur Prüfung durch Menschen (nur globale Moderation; ohne Namen). */
export async function getAiFlagQueue(): Promise<AiFlag[]> {
  const supabase = await createSupabaseServerClient();
  const { data, error } = await supabase.rpc("ai_flag_queue");
  if (error) return [];
  return (data ?? []).map((f) => ({
    type: f.target_type === "comment" ? "comment" : "post",
    id: f.target_id,
    postId: f.post_id,
    groupId: f.group_id,
    body: f.body ?? "",
    categories: f.categories ?? [],
    flaggedAt: f.flagged_at,
  }));
}

/** Kategorien je Inhalt (für Hinweis-Badges in der Vorab-Freigabe). */
export async function getAiFlagsFor(ids: string[]): Promise<Record<string, string[]>> {
  if (ids.length === 0) return {};
  const supabase = await createSupabaseServerClient();
  const { data, error } = await supabase.rpc("ai_flags_for", { p_ids: ids });
  if (error) return {};
  return Object.fromEntries((data ?? []).map((f) => [f.target_id, f.categories ?? []]));
}
