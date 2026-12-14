import { Suspense } from "react";
import { UpcomingHints } from "@/features/events/components/reminders";
import { getTranslations } from "next-intl/server";
import { Bell, MessagesSquare, Settings } from "lucide-react";
import { Link } from "@/i18n/navigation";
import { PageSkeleton } from "@/components/layout/page-skeleton";
import { Button } from "@/components/ui/button";
import { EmptyState } from "@/components/ui/empty-state";
import { PageHeader } from "@/features/app/components/page-header";
import { NoticeList } from "@/features/community/components/notices";
import { getCommunityStatus, getNotices } from "@/features/community/queries";
import { AppNotificationList, MarkAllReadButton } from "@/features/notifications/components/notification-list";
import { getMyNotifications } from "@/features/notifications/queries";
import { appUser } from "@/lib/auth/session";

export default async function NotificationsPage() {
  const t = await getTranslations("common");
  return (
    <Suspense fallback={<PageSkeleton label={t("loading")} />}>
      <Notifications />
    </Suspense>
  );
}

/** Benachrichtigungen innerhalb der App (sachlich, ohne Druck; Moderationshinweise darunter). */
async function Notifications() {
  await appUser();
  const t = await getTranslations("notices");
  const tn = await getTranslations("notifications");
  const [items, notices, status] = await Promise.all([getMyNotifications(), getNotices(), getCommunityStatus()]);
  const unread = items.some((n) => !n.read) || notices.some((n) => !n.read);
  return (
    <div className="mx-auto flex w-full max-w-2xl flex-col gap-6">
      <PageHeader
        title={t("title")}
        description={t("subtitle")}
        action={
          <div className="flex flex-wrap gap-2">
            {unread ? <MarkAllReadButton /> : null}
            <Button variant="ghost" size="sm" asChild>
              <Link href="/settings/notifications">
                <Settings aria-hidden />
                {tn("settingsLink")}
              </Link>
            </Button>
          </div>
        }
      />
      <UpcomingHints />
      {status.unreadMessages ? (
        <div className="flex flex-wrap items-center gap-3 rounded-lg border border-border bg-surface p-4">
          <MessagesSquare aria-hidden className="size-5 text-foreground" />
          <p className="flex-1 text-foreground">{t("unreadMessages", { count: status.unreadMessages })}</p>
          <Button variant="secondary" size="sm" asChild>
            <Link href="/messages">{t("openMessages")}</Link>
          </Button>
        </div>
      ) : null}
      {items.length === 0 && notices.length === 0 ? (
        <EmptyState icon={<Bell />} title={t("emptyTitle")} description={t("emptyText")} />
      ) : null}
      {items.length > 0 ? <AppNotificationList notifications={items} /> : null}
      {notices.length > 0 ? (
        <section className="flex flex-col gap-3" aria-labelledby="moderation-notices">
          <h2 id="moderation-notices" className="text-h3">
            {tn("moderationNotices")}
          </h2>
          <NoticeList notices={notices} />
        </section>
      ) : null}
    </div>
  );
}
