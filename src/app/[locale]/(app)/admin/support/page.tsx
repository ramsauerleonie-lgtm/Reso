import { Suspense } from "react";
import { getTranslations } from "next-intl/server";
import { PageSkeleton } from "@/components/layout/page-skeleton";
import { Link } from "@/i18n/navigation";
import { PageHeader } from "@/features/app/components/page-header";
import { NoPermission } from "@/features/admin/components/no-permission";
import { getMyPermissions } from "@/features/admin/queries";
import { QueueList } from "@/features/support/components/support-ui";
import { getSupportQueue } from "@/features/support/queries";
import { TICKET_STATUSES, type TicketStatus } from "@/features/support/schemas";
import { appUser } from "@/lib/auth/session";
import { cn } from "@/lib/utils";

type Props = PageProps<"/[locale]/admin/support">;

export default async function AdminSupportPage({ searchParams }: Props) {
  const t = await getTranslations("common");
  return (
    <Suspense fallback={<PageSkeleton label={t("loading")} />}>
      <AdminSupport searchParams={searchParams} />
    </Suspense>
  );
}

const FILTERS = ["active", "mine", ...TICKET_STATUSES] as const;

async function AdminSupport({ searchParams }: Pick<Props, "searchParams">) {
  await appUser();
  const t = await getTranslations("support");
  if (!(await getMyPermissions()).has("support.manage")) {
    return (
      <>
        <PageHeader title={t("queue.title")} />
        <NoPermission />
      </>
    );
  }
  const sp = await searchParams;
  const raw = typeof sp.filter === "string" ? sp.filter : "active";
  const filter = (FILTERS as readonly string[]).includes(raw) ? (raw as (typeof FILTERS)[number]) : "active";
  const rows = await getSupportQueue(
    filter === "active" || filter === "mine" ? null : (filter as TicketStatus),
    filter === "mine",
  );
  return (
    <>
      <PageHeader title={t("queue.title")} description={t("queue.intro")} />
      <nav aria-label={t("queue.filterLabel")} className="flex flex-wrap gap-2">
        {FILTERS.map((f) => (
          <Link
            key={f}
            href={f === "active" ? "/admin/support" : `/admin/support?filter=${f}`}
            aria-current={f === filter ? "page" : undefined}
            className={cn(
              "inline-flex min-h-11 items-center rounded-full border px-4 text-small font-medium",
              "focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-ring",
              f === filter
                ? "border-accent bg-accent text-accent-foreground"
                : "border-border-input bg-surface text-foreground hover:border-accent",
            )}
          >
            {f === "active" ? t("queue.active") : f === "mine" ? t("queue.mine") : t(`statuses.${f}`)}
          </Link>
        ))}
      </nav>
      <div className="mt-4">
        <QueueList rows={rows} />
      </div>
      <p className="mt-6 max-w-2xl text-small text-muted">{t("queue.privacyNote")}</p>
    </>
  );
}
