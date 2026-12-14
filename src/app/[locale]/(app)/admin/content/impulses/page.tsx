import { Suspense } from "react";
import { getTranslations } from "next-intl/server";
import { PageSkeleton } from "@/components/layout/page-skeleton";
import { PageHeader } from "@/features/app/components/page-header";
import { ImpulseManager } from "@/features/cms/components/lists";
import { CmsNoAccess } from "@/features/cms/components/no-access";
import { getCmsAccess, getImpulses } from "@/features/cms/queries";
import { BackLink } from "@/features/growth/components/back-link";
import { appUser } from "@/lib/auth/session";

export default async function CmsImpulsesPage() {
  const t = await getTranslations("common");
  return (
    <Suspense fallback={<PageSkeleton label={t("loading")} />}>
      <CmsImpulses />
    </Suspense>
  );
}

async function CmsImpulses() {
  await appUser();
  const t = await getTranslations("cms");
  if (!(await getCmsAccess()).canEdit) return <CmsNoAccess />;
  const impulses = await getImpulses();
  return (
    <>
      <BackLink href="/admin/content" label={t("backToPrograms")} />
      <PageHeader title={t("impulses.title")} description={t("impulses.intro")} />
      <ImpulseManager impulses={impulses} />
    </>
  );
}
