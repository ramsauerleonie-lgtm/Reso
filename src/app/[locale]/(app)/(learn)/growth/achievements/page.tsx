import { Suspense } from "react";
import { PageSkeleton } from "@/components/layout/page-skeleton";
import { getTranslations } from "next-intl/server";
import { Award } from "lucide-react";
import { EmptyState } from "@/components/ui/empty-state";
import { PageHeader } from "@/features/app/components/page-header";
import { BackLink } from "@/features/growth/components/back-link";
import { BadgeGrid, PointsCard } from "@/features/growth/components/achievements";
import { getAchievements } from "@/features/growth/queries";
import { appUser } from "@/lib/auth/session";

/** Resonanzpunkte, Abzeichen und Meilensteine – nur sichtbar für die Person selbst, ohne Ranglisten. */
export default async function AchievementsPage() {
  const t = await getTranslations("common");
  return (
    <Suspense fallback={<PageSkeleton label={t("loading")} />}>
      <AchievementsContent />
    </Suspense>
  );
}

async function AchievementsContent() {
  const t = await getTranslations("growth.achievements");
  await appUser();
  const data = await getAchievements();
  return (
    <div className="flex flex-col gap-6">
      <div>
        <BackLink href="/growth" label={t("backToGrowth")} />
        <PageHeader title={t("title")} description={t("subtitle")} />
      </div>
      {data ? (
        <>
          <PointsCard points={data.points} />
          <section className="flex flex-col gap-3" aria-labelledby="badges-title">
            <h2 id="badges-title" className="text-h3">
              {t("badgesTitle")}
            </h2>
            <BadgeGrid badges={data.badges} />
          </section>
          <section className="flex flex-col gap-2">
            <h2 className="text-h3">{t("howTitle")}</h2>
            <ul className="list-disc pl-5 text-body">
              <li>{t("howContent")}</li>
              <li>{t("howModule")}</li>
              <li>{t("howGoal")}</li>
              <li>{t("howProject")}</li>
              <li>{t("howNever")}</li>
            </ul>
          </section>
        </>
      ) : (
        <EmptyState icon={<Award />} title={t("errorTitle")} description={t("errorText")} />
      )}
    </div>
  );
}
