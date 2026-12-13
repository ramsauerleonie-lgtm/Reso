import { Suspense } from "react";
import { connection } from "next/server";
import { getFormatter, getTranslations } from "next-intl/server";
import { Heart, MessageCircle, Plus } from "lucide-react";
import { Link } from "@/i18n/navigation";
import { PageSkeleton } from "@/components/layout/page-skeleton";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { EmptyState } from "@/components/ui/empty-state";
import { ListGroup, ListRowContent } from "@/components/ui/list-row";
import { PageHeader } from "@/features/app/components/page-header";
import { BackLink } from "@/features/growth/components/back-link";
import { CheckinCharts } from "@/features/growth/components/checkin-charts";
import { LinkTabs } from "@/features/growth/components/link-tabs";
import { getCheckins } from "@/features/growth/queries";
import { addDays, berlinDate, dailyAverages, dayRange, DIMENSIONS, TOPICS } from "@/features/growth/schemas";
import { appUser } from "@/lib/auth/session";

type Props = PageProps<"/[locale]/progress/checkins">;

export default async function CheckinInsightsPage({ searchParams }: Props) {
  const t = await getTranslations("common");
  return (
    <Suspense fallback={<PageSkeleton label={t("loading")} />}>
      <Insights searchParams={searchParams} />
    </Suspense>
  );
}

/**
 * Persönliche Auswertung (Master-Prompt §19): Woche/Monat, Entwicklungen je Dimension,
 * Themen und eigene Reflexionen. Nur die Person selbst sieht diese Seite. Keine
 * Diagnosen, keine Bewertung, keine Vergleiche.
 */
async function Insights({ searchParams }: Pick<Props, "searchParams">) {
  await appUser();
  await connection();
  const sp = await searchParams;
  const range = sp.range === "month" ? "month" : "week";
  const t = await getTranslations("growth.insights");
  const tc = await getTranslations("growth.checkin");
  const format = await getFormatter();
  const today = berlinDate(new Date());
  const from = addDays(today, range === "month" ? -29 : -6);
  const days = dayRange(from, today);
  const rows = await getCheckins(`${addDays(from, -1)}T00:00:00Z`, `${addDays(today, 2)}T00:00:00Z`);
  const inRange = rows.filter((r) => days.includes(berlinDate(new Date(r.createdAt))));
  const averages = dailyAverages(inRange, days);
  const label = (d: string) =>
    format.dateTime(
      new Date(`${d}T12:00:00Z`),
      range === "month" ? { day: "numeric", month: "numeric", timeZone: "UTC" } : { weekday: "short", timeZone: "UTC" },
    );
  const fullLabel = (d: string) =>
    format.dateTime(new Date(`${d}T12:00:00Z`), { weekday: "long", day: "numeric", month: "long", timeZone: "UTC" });
  const series = Object.fromEntries(
    DIMENSIONS.map((dim) => [
      dim,
      averages[dim].map((p) => ({ label: label(p.date), fullLabel: fullLabel(p.date), value: p.value })),
    ]),
  ) as Parameters<typeof CheckinCharts>[0]["series"];
  const topicCounts = TOPICS.map((topic) => ({
    topic,
    count: inRange.filter((r) => r.topics.includes(topic)).length,
  })).filter((x) => x.count > 0);
  const reflections = inRange.filter((r) => r.reflection || r.note);

  return (
    <div className="flex flex-col gap-6">
      <div>
        <BackLink href="/progress" label={t("backToProgress")} />
        <PageHeader
          title={t("title")}
          description={t("subtitle")}
          action={
            <Button variant="primary" size="sm" asChild>
              <Link href="/checkin">
                <Plus aria-hidden />
                {t("newCheckin")}
              </Link>
            </Button>
          }
        />
      </div>
      <LinkTabs
        label={t("rangeLabel")}
        active={range}
        tabs={[
          { key: "week", href: "/progress/checkins", label: t("week") },
          { key: "month", href: "/progress/checkins?range=month", label: t("month") },
        ]}
      />
      {inRange.length === 0 ? (
        <EmptyState
          icon={<MessageCircle />}
          title={t("emptyTitle")}
          description={t("emptyText")}
          action={
            <Button variant="primary" asChild>
              <Link href="/checkin">{t("newCheckin")}</Link>
            </Button>
          }
        />
      ) : (
        <>
          <p className="text-body">{t("count", { count: inRange.length })}</p>
          <CheckinCharts series={series} dimensions={DIMENSIONS} />
          {topicCounts.length > 0 ? (
            <Card className="flex flex-col gap-3">
              <h2 className="text-h3">{t("topicsTitle")}</h2>
              <ul className="flex flex-col gap-2">
                {topicCounts.map((x) => (
                  <li key={x.topic} className="flex items-center justify-between text-base">
                    <span className="text-foreground">{tc(`topics.${x.topic}`)}</span>
                    <span className="tabular text-body">{t("times", { count: x.count })}</span>
                  </li>
                ))}
              </ul>
            </Card>
          ) : null}
          <section className="flex flex-col gap-3" aria-labelledby="own-reflections">
            <h2 id="own-reflections" className="text-h3">
              {t("reflectionsTitle")}
            </h2>
            {reflections.length === 0 ? (
              <p className="text-body">{t("noReflections")}</p>
            ) : (
              <ListGroup>
                {reflections.map((r) => (
                  <li key={r.id}>
                    <Link href={`/progress/entries/${r.id}`}>
                      <ListRowContent
                        icon={<Heart />}
                        title={r.reflection ?? r.note ?? ""}
                        subtitle={format.dateTime(new Date(r.createdAt), { dateStyle: "medium", timeStyle: "short" })}
                      />
                    </Link>
                  </li>
                ))}
              </ListGroup>
            )}
          </section>
        </>
      )}
      <p className="text-small text-muted">{t("privacyNote")}</p>
    </div>
  );
}
