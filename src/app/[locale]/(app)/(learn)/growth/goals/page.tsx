import { Suspense } from "react";
import { PageSkeleton } from "@/components/layout/page-skeleton";
import { getTranslations } from "next-intl/server";
import { Target } from "lucide-react";
import { EmptyState } from "@/components/ui/empty-state";
import { PageHeader } from "@/features/app/components/page-header";
import { BackLink } from "@/features/growth/components/back-link";
import { GoalCard, GoalForm } from "@/features/growth/components/goals-board";
import { getGoals } from "@/features/growth/queries";
import { appUser } from "@/lib/auth/session";

/** „Meine Ziele“: selbst gesetzte Ziele mit Schritten. Kein Druck – pausieren ist jederzeit möglich. */
export default async function GoalsPage() {
  const t = await getTranslations("common");
  return (
    <Suspense fallback={<PageSkeleton label={t("loading")} />}>
      <GoalsContent />
    </Suspense>
  );
}

async function GoalsContent() {
  const t = await getTranslations("growth.goals");
  await appUser();
  const goals = await getGoals();
  const groups = (["active", "paused", "achieved"] as const)
    .map((status) => ({ status, items: goals.filter((g) => g.status === status) }))
    .filter((g) => g.items.length > 0);
  return (
    <div className="flex flex-col gap-6">
      <div>
        <BackLink href="/growth" label={t("backToGrowth")} />
        <PageHeader title={t("title")} description={t("subtitle")} />
      </div>
      <div className="grid gap-6 lg:grid-cols-[1fr_24rem] lg:items-start">
        <div className="flex flex-col gap-6">
          {groups.length === 0 ? (
            <EmptyState icon={<Target />} title={t("emptyTitle")} description={t("emptyText")} />
          ) : (
            groups.map((g) => (
              <section key={g.status} className="flex flex-col gap-3" aria-labelledby={`goals-${g.status}`}>
                <h2 id={`goals-${g.status}`} className="text-h3">
                  {t(`groups.${g.status}`)}
                </h2>
                {g.items.map((goal) => (
                  <GoalCard key={goal.id} goal={goal} />
                ))}
              </section>
            ))
          )}
        </div>
        <GoalForm />
      </div>
    </div>
  );
}
