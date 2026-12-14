"use server";

import { refresh } from "next/cache";
import { z } from "zod";
import { getCurrentUser } from "@/lib/auth/session";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { isPurchaseTestMode } from "@/lib/integrations/config";
import { ingestTestPurchase, PURCHASE_EVENT_TYPES } from "@/lib/integrations/purchases";
import { getMyPermissions } from "@/features/admin/queries";
import { AI_CHAT_ROLES, NOTICE_ROLES } from "./schemas";

export type IntegrationError =
  | "notAllowed"
  | "invalidInput"
  | "notFound"
  | "refTaken"
  | "testModeDisabled"
  | "testAddress"
  | "limitReached"
  | "generic";
export type IntegrationResult<T = undefined> = { ok: true; data?: T } | { ok: false; error: IntegrationError };

function dbError(code?: string): IntegrationError {
  if (code === "42501") return "notAllowed";
  if (code === "22023") return "invalidInput";
  if (code === "P0002") return "notFound";
  if (code === "RS410") return "refTaken";
  if (code === "RS429") return "limitReached";
  return "generic";
}

async function client() {
  if (!(await getCurrentUser())) return null;
  return createSupabaseServerClient();
}

/** Wartende Käufe mit der eigenen, bestätigten E-Mail-Adresse übernehmen. */
export async function claimPurchasesAction(): Promise<IntegrationResult<{ count: number }>> {
  const supabase = await client();
  if (!supabase) return { ok: false, error: "notAllowed" };
  const { data, error } = await supabase.rpc("claim_my_purchases");
  if (error) return { ok: false, error: dbError(error.code) };
  refresh();
  return { ok: true, data: { count: Number(data ?? 0) } };
}

export async function setProductRefAction(productId: string, ref: string): Promise<IntegrationResult> {
  const v = z
    .object({
      productId: z.uuid(),
      ref: z
        .string()
        .trim()
        .max(120)
        .regex(/^[A-Za-z0-9_.:-]*$/),
    })
    .safeParse({ productId, ref });
  const supabase = await client();
  if (!supabase || !v.success) return { ok: false, error: "invalidInput" };
  const { error } = await supabase.rpc("set_product_ref", { p_product: v.data.productId, p_ref: v.data.ref });
  if (error) return { ok: false, error: dbError(error.code) };
  refresh();
  return { ok: true };
}

export async function retryPurchaseEventAction(id: string): Promise<IntegrationResult<{ status: string }>> {
  const v = z.uuid().safeParse(id);
  const supabase = await client();
  if (!supabase || !v.success) return { ok: false, error: "invalidInput" };
  const { data, error } = await supabase.rpc("retry_purchase_event", { p_id: v.data });
  if (error) return { ok: false, error: dbError(error.code) };
  refresh();
  return { ok: true, data: { status: String(data ?? "") } };
}

export async function ignorePurchaseEventAction(id: string): Promise<IntegrationResult> {
  const v = z.uuid().safeParse(id);
  const supabase = await client();
  if (!supabase || !v.success) return { ok: false, error: "invalidInput" };
  const { error } = await supabase.rpc("ignore_purchase_event", { p_id: v.data });
  if (error) return { ok: false, error: dbError(error.code) };
  refresh();
  return { ok: true };
}

const testPurchaseSchema = z.object({
  eventType: z.enum(PURCHASE_EVENT_TYPES),
  productRef: z.string().trim().min(1).max(120),
  purchaseRef: z.string().trim().min(1).max(120),
  email: z.email().max(254).or(z.literal("")),
  months: z.number().int().min(1).max(60).nullable(),
});

/**
 * Testmodus: erzeugt ein fiktives Kaufereignis (nur mit PURCHASE_TEST_MODE=true, nur Lizenzverwaltung,
 * nur fiktive Adressen). Läuft durch dieselbe Verarbeitung wie echte Ereignisse.
 */
export async function createTestPurchaseAction(
  input: z.input<typeof testPurchaseSchema>,
): Promise<IntegrationResult<{ status: string; duplicate: boolean }>> {
  if (!isPurchaseTestMode()) return { ok: false, error: "testModeDisabled" };
  const v = testPurchaseSchema.safeParse(input);
  if (!v.success) return { ok: false, error: "invalidInput" };
  if (!(await getCurrentUser())) return { ok: false, error: "notAllowed" };
  const permissions = await getMyPermissions();
  if (!permissions.has("licenses.manage")) return { ok: false, error: "notAllowed" };
  try {
    const result = await ingestTestPurchase({
      externalId: `test-${crypto.randomUUID()}`,
      eventType: v.data.eventType,
      productRef: v.data.productRef,
      purchaseRef: v.data.purchaseRef,
      email: v.data.email ? v.data.email.toLowerCase() : null,
      months: v.data.months,
    });
    refresh();
    return { ok: true, data: { status: result.status, duplicate: result.duplicate } };
  } catch (e) {
    const message = e instanceof Error ? e.message : "";
    if (message === "invalid_test_address") return { ok: false, error: "testAddress" };
    if (message === "test_mode_disabled") return { ok: false, error: "testModeDisabled" };
    return { ok: false, error: "generic" };
  }
}

const aiSchema = z.object({
  chatbotEnabled: z.boolean(),
  chatbotRoles: z.array(z.enum(AI_CHAT_ROLES)).max(4),
  moderationEnabled: z.boolean(),
});

export async function saveAiSettingsAction(input: z.input<typeof aiSchema>): Promise<IntegrationResult> {
  const v = aiSchema.safeParse(input);
  const supabase = await client();
  if (!supabase || !v.success) return { ok: false, error: "invalidInput" };
  const a = await supabase.rpc("admin_set_setting", {
    p_key: "ai.chatbot",
    p_value: { enabled: v.data.chatbotEnabled, roles: [...new Set(v.data.chatbotRoles)] },
  });
  if (a.error) return { ok: false, error: dbError(a.error.code) };
  const b = await supabase.rpc("admin_set_setting", {
    p_key: "ai.moderation",
    p_value: { enabled: v.data.moderationEnabled },
  });
  if (b.error) return { ok: false, error: dbError(b.error.code) };
  refresh();
  return { ok: true };
}

const noticeSchema = z
  .object({
    roles: z.array(z.enum(NOTICE_ROLES)).min(1).max(4),
    schoolId: z.uuid().nullable(),
    title: z.string().trim().min(1).max(120),
    body: z.string().trim().max(2000),
  })
  .refine((v) => !(v.schoolId && v.roles.includes("private_participant")));

/** Mitteilung der Verwaltung (sachlich, ohne Druck). Recht, Bereich und Rate-Limit prüft die Datenbank. */
export async function sendAdminNoticeAction(
  input: z.input<typeof noticeSchema>,
): Promise<IntegrationResult<{ count: number }>> {
  const v = noticeSchema.safeParse(input);
  const supabase = await client();
  if (!supabase || !v.success) return { ok: false, error: "invalidInput" };
  const { data, error } = await supabase.rpc("send_admin_notice", {
    p_roles: [...new Set(v.data.roles)],
    p_school: v.data.schoolId as string,
    p_title: v.data.title,
    p_body: v.data.body,
  });
  if (error) return { ok: false, error: dbError(error.code) };
  return { ok: true, data: { count: Number(data ?? 0) } };
}

export async function dismissAiFlagAction(type: string, id: string): Promise<IntegrationResult> {
  const v = z.object({ type: z.enum(["post", "comment"]), id: z.uuid() }).safeParse({ type, id });
  const supabase = await client();
  if (!supabase || !v.success) return { ok: false, error: "invalidInput" };
  const { error } = await supabase.rpc("dismiss_ai_flag", { p_type: v.data.type, p_id: v.data.id });
  if (error) return { ok: false, error: dbError(error.code) };
  refresh();
  return { ok: true };
}
