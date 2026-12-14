import "server-only";
import { z } from "zod";
import { createSupabaseAdminClient } from "@/lib/supabase/admin";
import { isPurchaseTestMode } from "./config";

/**
 * Neutrale Kauf-Schnittstelle. Ein Anbieter-Adapter prüft die Echtheit eines Webhooks
 * (Signatur o. Ä.) und übersetzt ihn in dieses Format; Verarbeitung, Doppelerkennung,
 * Lizenzanlage und Protokoll übernimmt die Datenbank (`ingest_purchase_event`).
 *
 * Für Ablefy ist bewusst KEIN Adapter hinterlegt: Endpunkte, Felder und Signaturverfahren
 * werden erst nach Prüfung der offiziellen Dokumentation umgesetzt (keine erfundenen APIs).
 * Bis dahin: Aktivierungscodes + administrative Zuordnung, Testmodus für die Entwicklung.
 */
export const PURCHASE_EVENT_TYPES = ["purchase", "renewal", "refund", "cancellation", "expiry"] as const;

export const normalizedPurchaseSchema = z.object({
  externalId: z.string().trim().min(1).max(200),
  eventType: z.enum(PURCHASE_EVENT_TYPES),
  productRef: z.string().trim().min(1).max(120),
  purchaseRef: z.string().trim().min(1).max(120),
  email: z.email().max(254).nullable(),
  occurredAt: z.iso.datetime({ offset: true }).nullable().optional(),
  months: z.number().int().min(1).max(60).nullable().optional(),
});
export type NormalizedPurchase = z.infer<typeof normalizedPurchaseSchema>;

export type PurchaseProvider = "ablefy" | "test";

export interface PurchaseAdapter {
  provider: Exclude<PurchaseProvider, "test">;
  /** Prüft Echtheit (z. B. Signatur mit serverseitigem Geheimnis) und liefert normalisierte Ereignisse; `null` = abgelehnt. */
  verifyAndParse(request: Request): Promise<NormalizedPurchase[] | null>;
}

/** Registrierte Adapter. Leer, bis eine dokumentierte Anbindung freigegeben ist. */
const ADAPTERS: Partial<Record<PurchaseProvider, PurchaseAdapter>> = {};

export function getPurchaseAdapter(provider: string): PurchaseAdapter | null {
  return provider === "ablefy" ? (ADAPTERS.ablefy ?? null) : null;
}

export type IngestResult = { id: string; status: string; duplicate: boolean };

export async function ingestPurchase(provider: PurchaseProvider, event: NormalizedPurchase): Promise<IngestResult> {
  const admin = createSupabaseAdminClient();
  const { data, error } = await admin.rpc("ingest_purchase_event", {
    p_provider: provider,
    p_external_id: event.externalId,
    p_event_type: event.eventType,
    p_product_ref: event.productRef,
    p_purchase_ref: event.purchaseRef,
    p_email: event.email ?? "",
    ...(event.occurredAt ? { p_occurred_at: event.occurredAt } : {}),
    ...(event.months ? { p_months: event.months } : {}),
  });
  if (error) throw new Error(error.code === "23514" ? "invalid_test_address" : "ingest_failed");
  const result = (data ?? {}) as { id?: string; status?: string; duplicate?: boolean };
  return { id: String(result.id ?? ""), status: String(result.status ?? ""), duplicate: Boolean(result.duplicate) };
}

/** Fiktive Adressen für den Testmodus (dieselbe Regel prüft die Datenbank). */
export const TEST_EMAIL_PATTERN = /@(example\.(com|org|net)|[a-z0-9.-]+\.(test|invalid))$/;

export async function ingestTestPurchase(event: NormalizedPurchase): Promise<IngestResult> {
  if (!isPurchaseTestMode()) throw new Error("test_mode_disabled");
  if (event.email && !TEST_EMAIL_PATTERN.test(event.email.toLowerCase())) throw new Error("invalid_test_address");
  return ingestPurchase("test", event);
}
