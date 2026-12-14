import { Suspense } from "react";
import { getFormatter, getTranslations } from "next-intl/server";
import { CalendarDays, ChevronLeft, ChevronRight, Download, Plus } from "lucide-react";
import { Link } from "@/i18n/navigation";
import { PageSkeleton } from "@/components/layout/page-skeleton";
import { Button } from "@/components/ui/button";
import { EmptyState } from "@/components/ui/empty-state";
import { PageHeader } from "@/features/app/components/page-header";
import { EventList } from "@/features/events/components/event-list";
import { canOrganize, getOrganizerScopes } from "@/features/events/organizer";
import { getCalendar } from "@/features/events/queries";
import { monthRange } from "@/features/events/schemas";
import { appUser } from "@/lib/auth/session";

type Props = PageProps<"/[locale]/events">;

export default async function EventsPage({ searchParams }: Props) {
  const t = await getTranslations("common");
  return (
    <Suspense fallback={<PageSkeleton label={t("loading")} />}>
      <Events searchParams={searchParams} />
    </Suspense>
  );
}

/** Kalender (§33): Termine der eigenen Zielgruppe je Monat; Verwaltende sehen auch Entwürfe. */
async function Events({ searchParams }: Pick<Props, "searchParams">) {
  await appUser();
  const sp = await searchParams;
  const range = monthRange(typeof sp.m === "string" ? sp.m : undefined);
  const t = await getTranslations("events");
  const format = await getFormatter();
  const [events, scopes] = await Promise.all([getCalendar(range.from, range.to), getOrganizerScopes("events")]);
  const inMonth = events.filter((e) => {
    const start = new Date(e.startsAt);
    const end = new Date(e.endsAt);
    const first = new Date(range.from.getTime() + 86_400_000);
    const last = new Date(range.to.getTime() - 86_400_000);
    return start < last && end > first;
  });
  return (
    <div className="mx-auto flex w-full max-w-3xl flex-col gap-6">
      <PageHeader
        title={t("title")}
        description={t("subtitle")}
        action={
          canOrganize(scopes) ? (
            <Button variant="primary" size="sm" asChild>
              <Link href="/events/new">
                <Plus aria-hidden />
                {t("new")}
              </Link>
            </Button>
          ) : undefined
        }
      />
      <nav aria-label={t("monthNav")} className="flex items-center justify-between gap-2">
        <Button variant="ghost" size="icon" asChild>
          <Link href={`/events?m=${range.prev}`} aria-label={t("prevMonth")}>
            <ChevronLeft aria-hidden />
          </Link>
        </Button>
        <p className="text-h3" aria-live="polite">
          {format.dateTime(range.first, { month: "long", year: "numeric", timeZone: "UTC" })}
        </p>
        <Button variant="ghost" size="icon" asChild>
          <Link href={`/events?m=${range.next}`} aria-label={t("nextMonth")}>
            <ChevronRight aria-hidden />
          </Link>
        </Button>
      </nav>
      {inMonth.length === 0 ? (
        <EmptyState icon={<CalendarDays />} title={t("emptyTitle")} description={t("emptyText")} />
      ) : (
        <EventList events={inMonth} />
      )}
      <div className="flex flex-wrap items-center gap-3 border-t border-border pt-4">
        <Button variant="secondary" size="sm" asChild>
          <a href="/api/calendar/mine" download>
            <Download aria-hidden />
            {t("exportMine")}
          </a>
        </Button>
        <p className="text-caption text-muted">{t("exportHint")}</p>
      </div>
    </div>
  );
}
