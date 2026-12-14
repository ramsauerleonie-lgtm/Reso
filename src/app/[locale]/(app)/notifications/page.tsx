import { Suspense } from "react";
import { UpcomingHints } from "@/features/events/components/reminders";
import { getTranslations } from "next-intl/server";
import { Bell, MessagesSquare } from "lucide-react";
import { Link } from "@/i18n/navigation";
import { PageSkeleton } from "@/components/layout/page-skeleton";
import { Button } from "@/components/ui/button";
import { EmptyState } from "@/components/ui/empty-state";
import { PageHeader } from "@/features/app/components/page-header";
import { MarkNoticesRead } from "@/features/community/components/lists";
import { NoticeList } from "@/features/community/components/notices";
import { getCommunityStatus, getNotices } from "@/features/community/queries";
import { appUser } from "@/lib/auth/session";

export default async function NotificationsPage() {
  const t = await getTranslations("common");
  return (
    <Suspense fallback={<PageSkeleton label={t("loading")} />}>
      <Notifications />
    </Suspense>
  );
}

/** Benachrichtigungen innerhalb der App (ohne Push; keine manipulativen Hinweise). */
async function Notifications() {
  await appUser();
  const t = await getTranslations("notices");
  const [notices, status] = await Promise.all([getNotices(), getCommunityStatus()]);
  const unread = notices.some((n) => !n.read);
  return (
    <div className="mx-auto flex w-full max-w-2xl flex-col gap-6">
      <PageHeader title={t("title")} description={t("subtitle")} action={unread ? <MarkNoticesRead /> : undefined} />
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
      {notices.length === 0 ? (
        <EmptyState icon={<Bell />} title={t("emptyTitle")} description={t("emptyText")} />
      ) : (
        <NoticeList notices={notices} />
      )}
    </div>
  );
}
