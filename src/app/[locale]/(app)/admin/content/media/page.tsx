import { Suspense } from "react";
import { getTranslations } from "next-intl/server";
import { PageSkeleton } from "@/components/layout/page-skeleton";
import { PageHeader } from "@/features/app/components/page-header";
import { MediaLibrary } from "@/features/cms/components/lists";
import { CmsNoAccess } from "@/features/cms/components/no-access";
import { getCmsAccess, getMediaLibrary } from "@/features/cms/queries";
import { BackLink } from "@/features/growth/components/back-link";
import { appUser } from "@/lib/auth/session";

export default async function CmsMediaPage() {
  const t = await getTranslations("common");
  return (
    <Suspense fallback={<PageSkeleton label={t("loading")} />}>
      <CmsMedia />
    </Suspense>
  );
}

async function CmsMedia() {
  await appUser();
  const t = await getTranslations("cms");
  if (!(await getCmsAccess()).canEdit) return <CmsNoAccess />;
  const assets = await getMediaLibrary();
  return (
    <>
      <BackLink href="/admin/content" label={t("backToPrograms")} />
      <PageHeader title={t("media.title")} description={t("media.intro")} />
      <MediaLibrary assets={assets} />
    </>
  );
}
