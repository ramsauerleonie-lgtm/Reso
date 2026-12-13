import { Suspense } from "react";
import { getTranslations } from "next-intl/server";
import { School } from "lucide-react";
import { PageSkeleton } from "@/components/layout/page-skeleton";
import { EmptyState } from "@/components/ui/empty-state";
import { PageHeader } from "@/features/app/components/page-header";
import { getMyTeacherSchools } from "@/features/classes/queries";
import { GroupCreateForm } from "@/features/community/components/group-forms";
import { getMemberCandidates } from "@/features/community/queries";
import { BackLink } from "@/features/growth/components/back-link";
import { locale as rootLocale } from "next/root-params";
import { requireRole } from "@/lib/auth/session";

export default async function NewGroupPage() {
  const t = await getTranslations("common");
  return (
    <Suspense fallback={<PageSkeleton label={t("loading")} />}>
      <NewGroup />
    </Suspense>
  );
}

/** Eigene Gruppe (z. B. Projekt- oder Programmgruppe) – nur Lehrkräfte, nur Personen der eigenen Schule. */
async function NewGroup() {
  const user = await requireRole(await rootLocale(), ["teacher"], "/community/new");
  const t = await getTranslations("community");
  const schools = await getMyTeacherSchools(user.id);
  const entries = await Promise.all(schools.map(async (s) => [s.id, await getMemberCandidates(s.id)] as const));
  return (
    <div className="mx-auto flex w-full max-w-2xl flex-col gap-6">
      <div>
        <BackLink href="/community" label={t("backToCommunity")} />
        <PageHeader title={t("newGroupTitle")} description={t("newGroupText")} />
      </div>
      {schools.length === 0 ? (
        <EmptyState icon={<School />} title={t("noSchoolTitle")} description={t("noSchoolText")} />
      ) : (
        <GroupCreateForm schools={schools} candidatesBySchool={Object.fromEntries(entries)} />
      )}
    </div>
  );
}
