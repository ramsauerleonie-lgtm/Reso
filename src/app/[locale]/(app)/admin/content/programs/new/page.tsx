import { Suspense } from "react";
import { getTranslations } from "next-intl/server";
import { PageSkeleton } from "@/components/layout/page-skeleton";
import { PageHeader } from "@/features/app/components/page-header";
import { ProgramForm } from "@/features/cms/components/forms";
import { CmsNoAccess } from "@/features/cms/components/no-access";
import { getCmsAccess, getMediaLibrary } from "@/features/cms/queries";
import { BackLink } from "@/features/growth/components/back-link";
import { appUser } from "@/lib/auth/session";

export default async function NewProgramPage() {
  const t = await getTranslations("common");
  return (
    <Suspense fallback={<PageSkeleton label={t("loading")} />}>
      <NewProgram />
    </Suspense>
  );
}

async function NewProgram() {
  await appUser();
  const t = await getTranslations("cms");
  const access = await getCmsAccess();
  if (!access.canEdit) return <CmsNoAccess />;
  const images = await getMediaLibrary("image");
  return (
    <>
      <BackLink href="/admin/content" label={t("backToPrograms")} />
      <PageHeader title={t("newProgram")} description={t("newProgramText")} />
      <ProgramForm images={images} />
    </>
  );
}
