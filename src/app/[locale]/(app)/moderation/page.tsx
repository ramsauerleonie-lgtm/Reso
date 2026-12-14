import { Suspense } from "react";
import { getTranslations } from "next-intl/server";
import { ShieldCheck } from "lucide-react";
import { PageSkeleton } from "@/components/layout/page-skeleton";
import { Card } from "@/components/ui/card";
import { EmptyState } from "@/components/ui/empty-state";
import { PageHeader } from "@/features/app/components/page-header";
import { getMyTeacherSchools } from "@/features/classes/queries";
import { QueueList, ReportList, RestrictForm, RestrictionList } from "@/features/community/components/moderation";
import {
  getCommunityStatus,
  getMemberCandidates,
  getModerationQueue,
  getModerationReports,
  getRestrictions,
} from "@/features/community/queries";
import { AiFlagList } from "@/features/integrations/components/ai-flags";
import { getAiFlagQueue, getAiFlagsFor } from "@/features/integrations/queries";
import { appUser } from "@/lib/auth/session";

export default async function ModerationPage() {
  const t = await getTranslations("common");
  return (
    <Suspense fallback={<PageSkeleton label={t("loading")} />}>
      <Moderation />
    </Suspense>
  );
}

/**
 * Moderation: Vorab-Freigaben, Meldungen, Einschränkungen. Lehrkräfte sehen ihre
 * Klassen-/Schulgruppen, globale Moderation die übergreifenden Gruppen und gemeldete Inhalte.
 */
async function Moderation() {
  const user = await appUser();
  const t = await getTranslations("moderation");
  const isTeacher = user.roles.includes("teacher");
  const [status, queue, reports, restrictions, schools] = await Promise.all([
    getCommunityStatus(),
    getModerationQueue(),
    getModerationReports(),
    getRestrictions(),
    isTeacher ? getMyTeacherSchools(user.id) : Promise.resolve([]),
  ]);
  const students = (await Promise.all(schools.map((s) => getMemberCandidates(s.id))))
    .flat()
    .filter((c) => c.kind === "student" && c.context);

  // KI-Hinweise nur für die globale Moderation (Prüfung durch Menschen, ohne Namen).
  const [aiFlags, aiQueueFlags] = status.isModerator
    ? await Promise.all([getAiFlagQueue(), getAiFlagsFor(queue.map((q) => q.id))])
    : [[], {}];

  if (!isTeacher && !status.isModerator) {
    return (
      <div className="flex flex-col gap-6">
        <PageHeader title={t("title")} />
        <EmptyState icon={<ShieldCheck />} title={t("noAccessTitle")} description={t("noAccessText")} />
      </div>
    );
  }

  return (
    <div className="mx-auto flex w-full max-w-3xl flex-col gap-8">
      <PageHeader title={t("title")} description={status.isModerator ? t("subtitleModerator") : t("subtitleTeacher")} />

      <section aria-labelledby="mod-queue" className="flex flex-col gap-3">
        <h2 id="mod-queue" className="text-h2">
          {t("queue.title")} <span className="tabular text-muted">({queue.length})</span>
        </h2>
        {queue.length === 0 ? (
          <p className="text-body">{t("queue.empty")}</p>
        ) : (
          <QueueList items={queue} aiFlags={aiQueueFlags} />
        )}
      </section>

      {aiFlags.length > 0 ? (
        <section aria-labelledby="mod-ai" className="flex flex-col gap-3">
          <h2 id="mod-ai" className="text-h2">
            {t("aiFlags.title")} <span className="tabular text-muted">({aiFlags.length})</span>
          </h2>
          <p className="text-small text-body">{t("aiFlags.intro")}</p>
          <AiFlagList flags={aiFlags} />
        </section>
      ) : null}

      <section aria-labelledby="mod-reports" className="flex flex-col gap-3">
        <h2 id="mod-reports" className="text-h2">
          {t("reports.title")} <span className="tabular text-muted">({reports.length})</span>
        </h2>
        <p className="text-small text-body">{t("reports.intro")}</p>
        {reports.length === 0 ? <p className="text-body">{t("reports.empty")}</p> : <ReportList reports={reports} />}
      </section>

      <section aria-labelledby="mod-restrictions" className="flex flex-col gap-3">
        <h2 id="mod-restrictions" className="text-h2">
          {t("restrictions.title")}
        </h2>
        <p className="text-small text-body">{t("restrictions.intro")}</p>
        <RestrictionList restrictions={restrictions} />
        {students.length ? (
          <Card className="flex flex-col gap-3">
            <h3 className="text-h3">{t("restrict.title")}</h3>
            <RestrictForm students={students} />
          </Card>
        ) : null}
      </section>
    </div>
  );
}
