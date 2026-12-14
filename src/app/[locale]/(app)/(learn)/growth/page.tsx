import { Suspense } from "react";
import { PageSkeleton } from "@/components/layout/page-skeleton";
import { getTranslations } from "next-intl/server";
import { Award, BarChart3, BookHeart, Bookmark, Heart, Sparkles, Target, TrendingUp } from "lucide-react";
import { Link } from "@/i18n/navigation";
import { ListGroup, ListRowContent } from "@/components/ui/list-row";
import { PageHeader } from "@/features/app/components/page-header";
import { PointsCard } from "@/features/growth/components/achievements";
import { getAchievements, getGoals, getJournal, getTraits } from "@/features/growth/queries";
import { appUser } from "@/lib/auth/session";

/** „Meine Entwicklung“ (Master-Prompt §25): geschützter persönlicher Bereich – nur für die Person selbst. */
export default async function GrowthPage() {
  const t = await getTranslations("common");
  return (
    <Suspense fallback={<PageSkeleton label={t("loading")} />}>
      <GrowthContent />
    </Suspense>
  );
}

async function GrowthContent() {
  const t = await getTranslations("growth.hub");
  await appUser();
  const [journal, goals, traits, achievements] = await Promise.all([
    getJournal(),
    getGoals(),
    getTraits(),
    getAchievements(),
  ]);
  const count = (kind: string) => journal.filter((j) => j.kind === kind).length;
  const rows = [
    {
      href: "/growth/strengths",
      icon: <Heart />,
      title: t("strengths"),
      sub: t("strengthsSub", { count: traits.length }),
    },
    {
      href: "/growth/goals",
      icon: <Target />,
      title: t("goals"),
      sub: t("goalsSub", { count: goals.filter((g) => g.status === "active").length }),
    },
    { href: "/growth/journal", icon: <BookHeart />, title: t("journal"), sub: t("entries", { count: journal.length }) },
    {
      href: "/growth/journal?kind=success",
      icon: <Sparkles />,
      title: t("successes"),
      sub: t("entries", { count: count("success") }),
    },
    {
      href: "/growth/journal?kind=change",
      icon: <TrendingUp />,
      title: t("changes"),
      sub: t("entries", { count: count("change") }),
    },
    { href: "/progress/checkins", icon: <BarChart3 />, title: t("insights"), sub: t("insightsSub") },
    { href: "/growth/achievements", icon: <Award />, title: t("achievements"), sub: t("achievementsSub") },
    { href: "/saved", icon: <Bookmark />, title: t("saved"), sub: t("savedSub") },
  ];
  return (
    <div className="flex flex-col gap-6">
      <PageHeader title={t("title")} description={t("subtitle")} />
      {achievements ? <PointsCard points={achievements.points} compact /> : null}
      <ListGroup>
        {rows.map((r) => (
          <li key={r.href}>
            <Link href={r.href}>
              <ListRowContent icon={r.icon} title={r.title} subtitle={r.sub} />
            </Link>
          </li>
        ))}
      </ListGroup>
      <p className="text-small text-muted">{t("note")}</p>
    </div>
  );
}
