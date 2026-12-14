import { Suspense } from "react";
import { PageSkeleton } from "@/components/layout/page-skeleton";
import { getFormatter, getLocale, getTranslations } from "next-intl/server";
import { Award, BarChart3, BookOpen, CalendarDays, Check, ListChecks, MessageCircle, Sparkles } from "lucide-react";
import { Link } from "@/i18n/navigation";
import { Card } from "@/components/ui/card";
import { EmptyState } from "@/components/ui/empty-state";
import { IconTile } from "@/components/ui/icon-tile";
import { ListGroup, ListRowContent } from "@/components/ui/list-row";
import { Progress } from "@/components/ui/progress";
import { ProgressRing } from "@/components/ui/progress-ring";
import { SectionHeader } from "@/components/ui/section-header";
import { PageHeader } from "@/features/app/components/page-header";
import { PointsCard } from "@/features/growth/components/achievements";
import { getAchievements, getPrivacyOverview } from "@/features/growth/queries";
import { ActivityChart } from "@/features/programs/components/activity-chart";
import { getLearningStats, getPrograms } from "@/features/programs/queries";
import { appUser } from "@/lib/auth/session";
import { cn } from "@/lib/utils";

/**
 * Fortschritt (Tafel 08 #1) – ausschließlich aus Lernaktivität (freigegebene Entscheidung).
 * Keine Ranglisten, keine Vergleiche mit anderen, keine Stimmungswerte.
 */
export default async function ProgressPage() {
  const t = await getTranslations("common");
  return (
    <Suspense fallback={<PageSkeleton label={t("loading")} />}>
      <ProgressContent />
    </Suspense>
  );
}

async function ProgressContent() {
  const t = await getTranslations("progress");
  await appUser();
  const format = await getFormatter();
  const locale = await getLocale();
  const [stats, programs, achievements, privacy] = await Promise.all([
    getLearningStats(),
    getPrograms(locale),
    getAchievements(),
    getPrivacyOverview(),
  ]);
  const mine = programs.filter((p) => p.mine);

  if (!stats) {
    return (
      <>
        <PageHeader title={t("title")} />
        <EmptyState icon={<Sparkles />} title={t("errorTitle")} description={t("errorText")} />
      </>
    );
  }

  const weekdays = Array.from({ length: 7 }, (_, i) =>
    format.dateTime(new Date(Date.UTC(2024, 0, 1 + i)), { weekday: "short", timeZone: "UTC" }),
  );
  const points = stats.last7Days.map((d) => {
    const date = new Date(`${d.date}T12:00:00Z`);
    return {
      label: format.dateTime(date, { weekday: "short", timeZone: "UTC" }),
      fullLabel: format.dateTime(date, { weekday: "long", day: "numeric", month: "long", timeZone: "UTC" }),
      completed: d.completed,
    };
  });
  const tiles = [
    { icon: <BookOpen />, value: stats.modulesCompleted, label: t("tileModules") },
    { icon: <ListChecks />, value: stats.exercisesCompleted, label: t("tileExercises") },
    { icon: <Check />, value: stats.contentsCompleted, label: t("tileUnits") },
    { icon: <MessageCircle />, value: privacy?.checkins ?? 0, label: t("tileCheckins") },
  ];
  const links = [
    { href: "/progress/calendar", icon: <CalendarDays />, title: t("linkCalendar"), sub: t("linkCalendarSub") },
    { href: "/progress/checkins", icon: <BarChart3 />, title: t("linkCheckins"), sub: t("linkCheckinsSub") },
    { href: "/growth/achievements", icon: <Award />, title: t("linkAchievements"), sub: t("linkAchievementsSub") },
  ];

  return (
    <div className="flex flex-col gap-6">
      <PageHeader title={t("title")} />

      <Card className="flex flex-col gap-4">
        <div>
          <p className="text-h2">{t("streakTitle", { count: stats.streakDays })}</p>
          <p className="text-small text-body">{stats.streakDays > 0 ? t("streakText") : t("streakZero")}</p>
        </div>
        <ol className="grid grid-cols-7 gap-1.5" aria-label={t("weekLabel")}>
          {weekdays.map((day, i) => {
            const active = stats.weekDays[i] ?? false;
            return (
              <li key={day} className="flex flex-col items-center gap-1">
                <span
                  className={cn(
                    "grid size-9 place-items-center rounded-full border",
                    active ? "border-primary bg-primary text-primary-foreground" : "border-border bg-surface",
                  )}
                >
                  {active ? <Check aria-hidden className="size-4 stroke-3" /> : null}
                </span>
                <span className="text-caption text-muted">{day}</span>
                <span className="sr-only">{active ? t("dayActive") : t("dayInactive")}</span>
              </li>
            );
          })}
        </ol>
      </Card>

      <ul className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        {tiles.map((tile) => (
          <li key={tile.label}>
            <Card className="flex h-full flex-col items-start gap-2 p-3.5">
              <IconTile size="sm">{tile.icon}</IconTile>
              <span className="tabular text-h2 text-foreground">{tile.value}</span>
              <span className="text-caption text-body">{tile.label}</span>
            </Card>
          </li>
        ))}
      </ul>

      <Card className="flex flex-col items-center gap-3 text-center">
        <h2 className="self-start text-h3">{t("balanceTitle")}</h2>
        <ProgressRing value={stats.weekPercent} label={t("balanceTitle")} caption={t("balanceCaption")} size={168} />
        <p className="text-small text-body">
          {t("balanceText", { done: stats.weekCompleted, goal: stats.goal })} ·{" "}
          {t("lastWeek", { percent: stats.prevWeekPercent })}
        </p>
      </Card>

      <Card className="flex flex-col gap-3">
        <h2 className="text-h3">{t("chartTitle")}</h2>
        <ActivityChart points={points} />
      </Card>

      {achievements ? <PointsCard points={achievements.points} compact /> : null}

      <ListGroup aria-label={t("linksLabel")}>
        {links.map((l) => (
          <li key={l.href}>
            <Link href={l.href}>
              <ListRowContent icon={l.icon} title={l.title} subtitle={l.sub} />
            </Link>
          </li>
        ))}
      </ListGroup>

      <section className="flex flex-col gap-3">
        <SectionHeader title={t("programsTitle")} />
        {mine.length === 0 ? (
          <p className="text-body">{t("noPrograms")}</p>
        ) : (
          <ul className="flex flex-col gap-3">
            {mine.map((p) => {
              const percent = p.mine && p.mine.total > 0 ? Math.round((p.mine.completed / p.mine.total) * 100) : 0;
              return (
                <li key={p.id}>
                  <Link
                    href={`/programs/${p.slug}`}
                    className="block rounded-lg focus-visible:outline-2 focus-visible:outline-ring"
                  >
                    <Card className="flex flex-col gap-2 hover:border-border-strong">
                      <span className="text-base font-medium text-foreground">{p.title}</span>
                      <Progress value={percent} label={p.title} showLabel valueText={`${percent} %`} />
                      <span className="text-caption text-muted">
                        {t("modulesOf", { done: p.mine?.completed ?? 0, total: p.mine?.total ?? 0 })}
                      </span>
                    </Card>
                  </Link>
                </li>
              );
            })}
          </ul>
        )}
      </section>
      <p className="text-caption text-muted">{t("privacyNote")}</p>
    </div>
  );
}
