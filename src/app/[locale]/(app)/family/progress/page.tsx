import { Suspense } from "react";
import { connection } from "next/server";
import { BarChart3, CheckCircle2, HeartHandshake } from "lucide-react";
import { getFormatter, getLocale, getTranslations } from "next-intl/server";
import { Link } from "@/i18n/navigation";
import { PageSkeleton } from "@/components/layout/page-skeleton";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { EmptyState } from "@/components/ui/empty-state";
import { PageHeader } from "@/features/app/components/page-header";
import { ChildPicker, ProgramProgress } from "@/features/family/components/family-ui";
import { WeeklyChart } from "@/features/family/components/weekly-chart";
import { getChildProgress, getChildren } from "@/features/family/queries";
import { DEFAULT_PERIOD, PERIODS, dateOnly, isPeriod, periodStart, pickChild } from "@/features/family/schemas";
import { LinkTabs } from "@/features/growth/components/link-tabs";
import { berlinDate } from "@/features/growth/schemas";
import { appUser } from "@/lib/auth/session";

type Props = PageProps<"/[locale]/family/progress">;

export default async function FamilyProgressPage({ searchParams }: Props) {
  const t = await getTranslations("common");
  return (
    <Suspense fallback={<PageSkeleton label={t("loading")} />}>
      <FamilyProgress searchParams={searchParams} />
    </Suspense>
  );
}

/** Lernfortschritt des Kindes (freigegeben: Programme, Module, Lerneinheiten je Woche). */
async function FamilyProgress({ searchParams }: Pick<Props, "searchParams">) {
  await appUser();
  const t = await getTranslations("family");
  const format = await getFormatter();
  const locale = await getLocale();
  const { child: childParam, weeks: weeksParam } = await searchParams;
  const children = await getChildren(locale);
  const child = pickChild(children, childParam);
  if (!child) {
    return (
      <>
        <PageHeader title={t("progress.title")} />
        <EmptyState
          icon={<HeartHandshake />}
          title={t("noChildrenTitle")}
          description={t("noChildrenText")}
          action={
            <Button asChild variant="primary" size="md">
              <Link href="/family/children">{t("linkTitle")}</Link>
            </Button>
          }
        />
      </>
    );
  }
  const period = isPeriod(weeksParam) ? weeksParam : DEFAULT_PERIOD;
  await connection();
  const today = berlinDate(new Date());
  const progress = await getChildProgress(child.childId, { from: periodStart(today, Number(period)) }, locale);
  const childQuery = children.length > 1 ? `child=${child.childId}&` : "";
  const total = progress?.weeks.reduce((sum, w) => sum + w.completed, 0) ?? 0;

  return (
    <div className="flex flex-col gap-6">
      <PageHeader title={t("progress.title")} description={t("progress.subtitle", { name: child.name })} />
      <ChildPicker items={children} active={child.childId} basePath="/family/progress" extra={`&weeks=${period}`} />
      {!progress ? (
        <EmptyState icon={<BarChart3 />} title={t("progress.errorTitle")} description={t("progress.errorText")} />
      ) : (
        <>
          <section aria-labelledby="programs-title" className="flex flex-col gap-3">
            <h2 id="programs-title" className="text-h3">
              {t("progress.programsTitle")}
            </h2>
            {progress.programs.length === 0 ? (
              <p className="text-body">{t("noPrograms")}</p>
            ) : (
              <ul className="grid gap-3 sm:grid-cols-2">
                {progress.programs.map((p) => (
                  <li key={p.programId}>
                    <ProgramProgress program={p} />
                  </li>
                ))}
              </ul>
            )}
          </section>

          <section aria-labelledby="activity-title" className="flex flex-col gap-3">
            <h2 id="activity-title" className="text-h3">
              {t("progress.activityTitle")}
            </h2>
            <LinkTabs
              label={t("progress.periodLabel")}
              active={period}
              tabs={PERIODS.map((p) => ({
                key: p,
                href: `/family/progress?${childQuery}weeks=${p}`,
                label: t("progress.period", { weeks: Number(p) }),
              }))}
            />
            <Card className="flex flex-col gap-3">
              <p className="text-body">{t("progress.periodTotal", { count: total, weeks: Number(period) })}</p>
              <WeeklyChart weeks={progress.weeks} childName={child.name} />
            </Card>
          </section>

          <section aria-labelledby="modules-title" className="flex flex-col gap-3">
            <h2 id="modules-title" className="text-h3">
              {t("progress.modulesTitle")}
            </h2>
            {progress.completedModules.length === 0 ? (
              <p className="text-body">{t("progress.noModules")}</p>
            ) : (
              <ul className="flex flex-col gap-2">
                {progress.completedModules.map((m) => (
                  <li key={`${m.programId}-${m.position}`}>
                    <Card className="flex items-start gap-3">
                      <CheckCircle2 aria-hidden className="mt-0.5 size-5 shrink-0 text-success" />
                      <div className="flex min-w-0 flex-col gap-0.5">
                        <p className="font-medium text-foreground">
                          {t("progress.moduleLine", {
                            n: m.position,
                            title: m.isPlaceholder || !m.title ? t("progress.titlePending") : m.title,
                          })}
                        </p>
                        <p className="text-small text-body">
                          {m.programTitle ?? t("programFallback")} ·{" "}
                          {t("progress.completedOn", {
                            date: format.dateTime(dateOnly(m.completedOn), { dateStyle: "medium" }),
                          })}
                        </p>
                      </div>
                    </Card>
                  </li>
                ))}
              </ul>
            )}
          </section>
          <Card className="flex flex-col gap-2">
            <h2 className="text-h3">{t("progress.seesTitle")}</h2>
            <ul className="list-disc pl-5 text-small text-body">
              <li>{t("progress.sees1")}</li>
              <li>{t("progress.sees2")}</li>
              <li>{t("progress.sees3")}</li>
            </ul>
          </Card>
        </>
      )}
    </div>
  );
}
