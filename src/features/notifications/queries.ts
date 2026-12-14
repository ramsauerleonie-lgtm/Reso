import "server-only";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { getPushConfig, getSmtpConfig } from "@/lib/integrations/config";
import { NOTIFICATION_CATEGORIES, type NotificationCategory } from "./format";

export type AppNotification = {
  id: string;
  kind: string;
  params: Record<string, unknown>;
  link: string | null;
  createdAt: string;
  read: boolean;
};

export async function getMyNotifications(limit = 50): Promise<AppNotification[]> {
  const supabase = await createSupabaseServerClient();
  const { data } = await supabase.rpc("my_notifications", { p_limit: limit });
  return (data ?? []).map((n) => ({
    id: n.id,
    kind: n.kind,
    params: (n.params ?? {}) as Record<string, unknown>,
    link: n.link,
    createdAt: n.created_at,
    read: n.read_at !== null,
  }));
}

export async function getUnreadNotificationCount(): Promise<number> {
  const supabase = await createSupabaseServerClient();
  const { data } = await supabase.rpc("notification_unread_count");
  return Number(data ?? 0);
}

export type CategorySetting = { category: NotificationCategory; inApp: boolean; email: boolean; push: boolean };

export type NotificationSettings = {
  /** Konto darf E-Mails/Push erhalten (erwachsen, bestätigt, kein Demo-Konto). */
  emailAllowed: boolean;
  pushAllowed: boolean;
  /** Kanal ist auf dem Server eingerichtet. */
  emailConfigured: boolean;
  pushConfigured: boolean;
  pushPublicKey: string | null;
  pushDevices: number;
  categories: CategorySetting[];
};

export async function getNotificationSettings(): Promise<NotificationSettings> {
  const supabase = await createSupabaseServerClient();
  const { data } = await supabase.rpc("my_notification_settings");
  const raw = (data ?? {}) as {
    email_allowed?: boolean;
    push_allowed?: boolean;
    push_devices?: number;
    categories?: { category: string; in_app: boolean; email: boolean; push: boolean }[];
  };
  const byKey = new Map((raw.categories ?? []).map((c) => [c.category, c]));
  const push = getPushConfig();
  return {
    emailAllowed: Boolean(raw.email_allowed),
    pushAllowed: Boolean(raw.push_allowed),
    emailConfigured: getSmtpConfig() !== null,
    pushConfigured: push !== null,
    pushPublicKey: push?.publicKey ?? null,
    pushDevices: Number(raw.push_devices ?? 0),
    categories: NOTIFICATION_CATEGORIES.map((category) => {
      const c = byKey.get(category);
      return { category, inApp: c?.in_app ?? true, email: c?.email ?? false, push: c?.push ?? false };
    }),
  };
}
