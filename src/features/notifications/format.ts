/**
 * Texte für Benachrichtigungen – gemeinsam für App-Liste und E-Mail.
 * Gespeichert werden nur Art + wenige Parameter (keine privaten Inhalte); der Text
 * entsteht erst bei der Anzeige in der Sprache der Person.
 */
export const NOTIFICATION_KINDS = [
  "module_available",
  "program_unlocked",
  "project_task",
  "message",
  "event_published",
  "event_reminder",
  "event_cancelled",
  "survey_open",
  "license_activated",
  "license_expiring",
  "admin_notice",
] as const;
export type NotificationKind = (typeof NOTIFICATION_KINDS)[number];

export const NOTIFICATION_CATEGORIES = ["learning", "messages", "events", "licenses", "projects", "admin"] as const;
export type NotificationCategory = (typeof NOTIFICATION_CATEGORIES)[number];

export function isNotificationKind(value: string): value is NotificationKind {
  return (NOTIFICATION_KINDS as readonly string[]).includes(value);
}

/** Mehrsprachige Titel (z. B. Produkttitel `{de, en}`) oder einfache Zeichenketten. */
export function localizedText(value: unknown, locale: string): string {
  if (typeof value === "string") return value;
  if (value && typeof value === "object") {
    const record = value as Record<string, unknown>;
    const text = record[locale] ?? record.de ?? Object.values(record)[0];
    return typeof text === "string" ? text : "";
  }
  return "";
}

type Translate = (key: string, values?: Record<string, string | number>) => string;

export type NotificationText = { title: string; body: string };

/**
 * `t` ist auf den Namensraum `notifications.kind` beschränkt.
 * `formatDate` formatiert Zeitpunkte (ISO) für die Anzeige.
 */
export function notificationText(
  t: Translate,
  kind: string,
  params: Record<string, unknown> | null | undefined,
  locale: string,
  formatDate: (iso: string) => string,
): NotificationText {
  const p = params ?? {};
  if (!isNotificationKind(kind)) return { title: t("fallback.title"), body: "" };
  if (kind === "admin_notice") {
    const title = localizedText(p.title, locale).trim();
    const body = localizedText(p.body, locale).trim();
    return { title: title || t("admin_notice.title"), body };
  }
  const startsAt = typeof p.starts_at === "string" ? formatDate(p.starts_at) : "";
  const endsAt = typeof p.ends_at === "string" ? formatDate(p.ends_at) : "";
  const values: Record<string, string | number> = {
    title: localizedText(p.title, locale) || "–",
    product: localizedText(p.product, locale) || "–",
    task: localizedText(p.task, locale) || "–",
    project: localizedText(p.project, locale) || "–",
    date: startsAt || endsAt || "–",
    days: typeof p.days === "number" ? p.days : 0,
  };
  return { title: t(`${kind}.title`, values), body: t(`${kind}.body`, values) };
}

/** Nur interne Pfade zulassen (Schutz vor offenen Weiterleitungen). */
export function safeNotificationLink(link: string | null | undefined): string | null {
  if (!link || !link.startsWith("/") || link.startsWith("//") || !/^\/[A-Za-z0-9/_?=&.-]*$/.test(link)) return null;
  return link;
}
