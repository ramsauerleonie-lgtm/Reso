"use server";

import { refresh } from "next/cache";
import { z } from "zod";
import { getCurrentUser } from "@/lib/auth/session";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { NOTIFICATION_CATEGORIES } from "./format";

export type NotificationError = "notAllowed" | "invalidInput" | "limitReached" | "demoReadOnly" | "generic";
export type NotificationResult = { ok: true } | { ok: false; error: NotificationError };

function dbError(code?: string): NotificationError {
  if (code === "42501") return "notAllowed";
  if (code === "22023") return "invalidInput";
  if (code === "RS429") return "limitReached";
  if (code === "RS451") return "demoReadOnly";
  return "generic";
}

async function client() {
  if (!(await getCurrentUser())) return null;
  return createSupabaseServerClient();
}

/** Alles als gelesen markieren: App-Hinweise und Moderationshinweise. */
export async function markAllNotificationsReadAction(): Promise<NotificationResult> {
  const supabase = await client();
  if (!supabase) return { ok: false, error: "notAllowed" };
  const [a, b] = await Promise.all([supabase.rpc("mark_notifications_read", {}), supabase.rpc("mark_notices_read")]);
  if (a.error) return { ok: false, error: dbError(a.error.code) };
  if (b.error && b.error.code !== "42501") return { ok: false, error: dbError(b.error.code) };
  refresh();
  return { ok: true };
}

export async function markNotificationReadAction(id: string): Promise<NotificationResult> {
  const v = z.uuid().safeParse(id);
  const supabase = await client();
  if (!supabase || !v.success) return { ok: false, error: "invalidInput" };
  const { error } = await supabase.rpc("mark_notifications_read", { p_ids: [v.data] });
  if (error) return { ok: false, error: dbError(error.code) };
  refresh();
  return { ok: true };
}

const settingSchema = z.object({
  category: z.enum(NOTIFICATION_CATEGORIES),
  inApp: z.boolean(),
  email: z.boolean(),
  push: z.boolean(),
});

export async function setNotificationSettingAction(input: z.input<typeof settingSchema>): Promise<NotificationResult> {
  const v = settingSchema.safeParse(input);
  const supabase = await client();
  if (!supabase || !v.success) return { ok: false, error: "invalidInput" };
  const { error } = await supabase.rpc("set_notification_setting", {
    p_category: v.data.category,
    p_in_app: v.data.inApp,
    p_email: v.data.email,
    p_push: v.data.push,
  });
  if (error) return { ok: false, error: dbError(error.code) };
  refresh();
  return { ok: true };
}

const subscriptionSchema = z.object({
  endpoint: z.url().startsWith("https://").max(1000),
  p256dh: z.string().min(20).max(200),
  auth: z.string().min(8).max(100),
});

/** Speichert das Push-Abo dieses Geräts (nur nach ausdrücklicher Zustimmung im Browser). */
export async function savePushSubscriptionAction(
  input: z.input<typeof subscriptionSchema>,
): Promise<NotificationResult> {
  const v = subscriptionSchema.safeParse(input);
  const supabase = await client();
  if (!supabase || !v.success) return { ok: false, error: "invalidInput" };
  const { error } = await supabase.rpc("save_push_subscription", {
    p_endpoint: v.data.endpoint,
    p_p256dh: v.data.p256dh,
    p_auth: v.data.auth,
  });
  if (error) return { ok: false, error: dbError(error.code) };
  refresh();
  return { ok: true };
}

/** Entfernt das Abo dieses Geräts bzw. (ohne Angabe) alle Geräte. */
export async function deletePushSubscriptionAction(endpoint?: string | null): Promise<NotificationResult> {
  const v = z.string().max(1000).nullish().safeParse(endpoint);
  const supabase = await client();
  if (!supabase || !v.success) return { ok: false, error: "invalidInput" };
  const { error } = await supabase.rpc("delete_push_subscription", v.data ? { p_endpoint: v.data } : {});
  if (error) return { ok: false, error: dbError(error.code) };
  refresh();
  return { ok: true };
}
