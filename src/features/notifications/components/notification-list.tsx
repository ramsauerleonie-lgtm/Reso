"use client";

import { useTransition } from "react";
import { useFormatter, useLocale, useTranslations } from "next-intl";
import {
  Bell,
  BookOpen,
  CalendarDays,
  ClipboardList,
  KeyRound,
  Megaphone,
  MessagesSquare,
  Sprout,
  type LucideIcon,
} from "lucide-react";
import { Link } from "@/i18n/navigation";
import { Button } from "@/components/ui/button";
import { useToast } from "@/components/ui/toast";
import { cn } from "@/lib/utils";
import { markAllNotificationsReadAction, markNotificationReadAction } from "../actions";
import { notificationText, safeNotificationLink } from "../format";
import type { AppNotification } from "../queries";

const ICONS: Record<string, LucideIcon> = {
  module_available: BookOpen,
  program_unlocked: BookOpen,
  project_task: Sprout,
  message: MessagesSquare,
  event_published: CalendarDays,
  event_reminder: CalendarDays,
  event_cancelled: CalendarDays,
  survey_open: ClipboardList,
  license_activated: KeyRound,
  license_expiring: KeyRound,
  admin_notice: Megaphone,
};

/** Benachrichtigungen in der App – sachlich, ohne Druck; Inhalte nur als Hinweis mit Link. */
export function AppNotificationList({ notifications }: { notifications: AppNotification[] }) {
  const t = useTranslations("notifications");
  const tk = useTranslations("notifications.kind");
  const format = useFormatter();
  const locale = useLocale();
  const [, startTransition] = useTransition();
  return (
    <ul className="flex flex-col gap-2">
      {notifications.map((n) => {
        const Icon = ICONS[n.kind] ?? Bell;
        const text = notificationText(
          (key, values) => tk(key as never, values as never),
          n.kind,
          n.params,
          locale,
          (iso) => format.dateTime(new Date(iso), { dateStyle: "medium", timeStyle: "short" }),
        );
        const link = safeNotificationLink(n.link);
        const markRead = () => {
          if (!n.read) startTransition(async () => void (await markNotificationReadAction(n.id)));
        };
        return (
          <li
            key={n.id}
            className={cn(
              "flex items-start gap-3 rounded-md border p-3",
              n.read ? "border-border bg-surface" : "border-accent/40 bg-surface-selected",
            )}
          >
            <Icon aria-hidden className="mt-0.5 size-5 shrink-0 text-foreground" />
            <div className="flex min-w-0 flex-1 flex-col gap-1">
              <p className="text-small font-medium text-foreground">
                {!n.read ? <span className="sr-only">{t("unread")}: </span> : null}
                {link && link !== "/notifications" ? (
                  <Link href={link} onClick={markRead} className="underline underline-offset-4">
                    {text.title}
                  </Link>
                ) : (
                  text.title
                )}
              </p>
              {text.body ? <p className="text-small break-words whitespace-pre-line text-body">{text.body}</p> : null}
              <p className="text-caption text-muted">
                <time dateTime={n.createdAt}>
                  {format.dateTime(new Date(n.createdAt), { dateStyle: "medium", timeStyle: "short" })}
                </time>
              </p>
            </div>
            {!n.read ? (
              <Button variant="ghost" size="sm" onClick={markRead} aria-label={t("markOneRead", { title: text.title })}>
                {t("markOneReadShort")}
              </Button>
            ) : null}
          </li>
        );
      })}
    </ul>
  );
}

export function MarkAllReadButton() {
  const t = useTranslations("notifications");
  const tErr = useTranslations("notifications.errors");
  const { toast } = useToast();
  const [pending, startTransition] = useTransition();
  return (
    <Button
      variant="secondary"
      size="sm"
      loading={pending}
      onClick={() =>
        startTransition(async () => {
          const r = await markAllNotificationsReadAction();
          if (!r.ok) toast({ title: tErr(r.error), tone: "error" });
        })
      }
    >
      {t("markAllRead")}
    </Button>
  );
}
