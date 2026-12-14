import "server-only";
import { createTranslator } from "next-intl";
import { getSiteUrl } from "@/lib/env";
import { createSupabaseAdminClient } from "@/lib/supabase/admin";
import { notificationText, safeNotificationLink } from "@/features/notifications/format";
import { routing } from "@/i18n/routing";
import { getPushConfig, getSmtpConfig } from "./config";
import { sendMail } from "./mailer";
import { sendPush } from "./push";

type Locale = (typeof routing.locales)[number];

async function messagesFor(locale: Locale) {
  return (await import(`../../../messages/${locale}.json`)).default;
}

function pickLocale(value: string | null | undefined): Locale {
  return (routing.locales as readonly string[]).includes(value ?? "") ? (value as Locale) : routing.defaultLocale;
}

export type EmailInput = { kind: string; params: Record<string, unknown> | null; link: string | null };

/** Baut eine reine Text-E-Mail ohne private Inhalte (nur Art und öffentliche Titel). */
export async function composeEmail(localeRaw: string | null | undefined, input: EmailInput) {
  const locale = pickLocale(localeRaw);
  const messages = await messagesFor(locale);
  const t = createTranslator({ locale, messages, namespace: "notifications" });
  const kindT = createTranslator({ locale, messages, namespace: "notifications.kind" });
  const dateFormat = new Intl.DateTimeFormat(locale === "de" ? "de-AT" : "en-GB", {
    dateStyle: "medium",
    timeStyle: "short",
    timeZone: "Europe/Vienna",
  });
  const text = notificationText(
    (key, values) => kindT(key as never, values as never),
    input.kind,
    input.params,
    locale,
    (iso) => dateFormat.format(new Date(iso)),
  );
  const site = getSiteUrl();
  const link = `${site}/${locale}${safeNotificationLink(input.link) ?? "/notifications"}`;
  const settings = `${site}/${locale}/settings/notifications`;
  const lines = [
    text.title,
    "",
    ...(text.body ? [text.body, ""] : []),
    `${t("email.open")}: ${link}`,
    "",
    "—",
    t("email.footer"),
    `${t("email.settings")}: ${settings}`,
  ];
  return { subject: `${t("email.subjectPrefix")} ${text.title}`.slice(0, 200), text: lines.join("\n") };
}

export async function composePush(localeRaw: string | null | undefined) {
  const locale = pickLocale(localeRaw);
  const t = createTranslator({ locale, messages: await messagesFor(locale), namespace: "notifications.pushPayload" });
  return { title: t("title"), body: t("body") };
}

export type DispatchResult = { configured: boolean; sent: number; failed: number };

/** Versendet wartende E-Mails (nur wenn SMTP konfiguriert ist). */
export async function dispatchEmails(limit = 50): Promise<DispatchResult> {
  if (!getSmtpConfig()) return { configured: false, sent: 0, failed: 0 };
  const admin = createSupabaseAdminClient();
  const { data, error } = await admin.rpc("claim_deliveries", { p_channel: "email", p_limit: limit });
  if (error) throw new Error("claim_deliveries failed");
  let sent = 0;
  let failed = 0;
  for (const row of data ?? []) {
    let ok = false;
    let reason: string | null = null;
    try {
      if (!row.email) throw new Error("no_address");
      const mail = await composeEmail(row.locale, {
        kind: row.kind,
        params: (row.params ?? null) as Record<string, unknown> | null,
        link: row.link,
      });
      ok = await sendMail({ to: row.email, ...mail });
    } catch (e) {
      // Keine Adressen oder Inhalte protokollieren – nur die Fehlerart.
      reason = e instanceof Error ? e.name.slice(0, 60) : "error";
    }
    await admin.rpc("finish_delivery", { p_id: row.id, p_ok: ok, p_error: reason ?? (ok ? undefined : "not_sent") });
    if (ok) sent += 1;
    else failed += 1;
  }
  return { configured: true, sent, failed };
}

/** Versendet wartende Push-Hinweise (nur mit VAPID-Schlüsseln). */
export async function dispatchPush(limit = 100): Promise<DispatchResult> {
  if (!getPushConfig()) return { configured: false, sent: 0, failed: 0 };
  const admin = createSupabaseAdminClient();
  const { data, error } = await admin.rpc("claim_deliveries", { p_channel: "push", p_limit: limit });
  if (error) throw new Error("claim_deliveries failed");
  let sent = 0;
  let failed = 0;
  for (const row of data ?? []) {
    const { data: targets } = await admin.rpc("push_targets", { p_user: row.user_id });
    const payload = await composePush(row.locale);
    let delivered = false;
    for (const target of targets ?? []) {
      const result = await sendPush(target, payload);
      if (result === "sent") delivered = true;
      if (result === "gone") await admin.rpc("remove_push_endpoint", { p_endpoint: target.endpoint });
    }
    await admin.rpc("finish_delivery", {
      p_id: row.id,
      p_ok: delivered,
      p_error: delivered ? undefined : "not_delivered",
    });
    if (delivered) sent += 1;
    else failed += 1;
  }
  return { configured: true, sent, failed };
}
