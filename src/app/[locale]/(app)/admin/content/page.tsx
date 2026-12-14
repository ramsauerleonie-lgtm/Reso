import { Suspense } from "react";
import { FileStack, HeartHandshake, Plus } from "lucide-react";
import { getLocale, getTranslations } from "next-intl/server";
import { Link } from "@/i18n/navigation";
import { PageSkeleton } from "@/components/layout/page-skeleton";
import { Button } from "@/components/ui/button";
import { PageHeader } from "@/features/app/components/page-header";
import { ProgramList } from "@/features/cms/components/lists";
import { CmsNoAccess } from "@/features/cms/components/no-access";
import { getCmsAccess, getCmsPrograms } from "@/features/cms/queries";
import { appUser } from "@/lib/auth/session";

export default async function CmsHomePage() {
  const t = await getTranslations("common");
  return (
    <Suspense fallback={<PageSkeleton label={t("loading")} />}>
      <CmsHome />
    </Suspense>
  );
}

async function CmsHome() {
  await appUser();
  const t = await getTranslations("cms");
  const access = await getCmsAccess();
  if (!access.canEdit) {
    return (
      <>
        <PageHeader title={t("title")} />
        <CmsNoAccess />
      </>
    );
  }
  const programs = await getCmsPrograms(await getLocale());
  return (
    <>
      <PageHeader title={t("title")} description={t("intro")} />
      <div className="mb-6 flex flex-wrap gap-2">
        <Button asChild variant="primary">
          <Link href="/admin/content/programs/new">
            <Plus aria-hidden />
            {t("newProgram")}
          </Link>
        </Button>
        <Button asChild variant="secondary">
          <Link href="/admin/content/media">
            <FileStack aria-hidden />
            {t("toMedia")}
          </Link>
        </Button>
        <Button asChild variant="secondary">
          <Link href="/admin/content/impulses">
            <HeartHandshake aria-hidden />
            {t("toImpulses")}
          </Link>
        </Button>
      </div>
      <h2 className="mb-3 text-h3">{t("programsTitle")}</h2>
      <ProgramList programs={programs} />
      <p className="mt-6 max-w-2xl text-small text-muted">{t("contentNote")}</p>
    </>
  );
}
