import { Suspense } from "react";
import { notFound } from "next/navigation";
import { Eye, Plus } from "lucide-react";
import { getLocale, getTranslations } from "next-intl/server";
import { z } from "zod";
import { Link } from "@/i18n/navigation";
import { PageSkeleton } from "@/components/layout/page-skeleton";
import { Button } from "@/components/ui/button";
import { PageHeader } from "@/features/app/components/page-header";
import { ProgramForm } from "@/features/cms/components/forms";
import { ModuleList, VersionList } from "@/features/cms/components/lists";
import { CmsNoAccess } from "@/features/cms/components/no-access";
import { StatusControls } from "@/features/cms/components/status-controls";
import { getCmsAccess, getCmsProgram, getMediaLibrary, getVersions } from "@/features/cms/queries";
import { BackLink } from "@/features/growth/components/back-link";
import { appUser } from "@/lib/auth/session";

type Props = PageProps<"/[locale]/admin/content/programs/[programId]">;

export default async function CmsProgramPage({ params }: Props) {
  const t = await getTranslations("common");
  return (
    <Suspense fallback={<PageSkeleton label={t("loading")} />}>
      <CmsProgram params={params} />
    </Suspense>
  );
}

async function CmsProgram({ params }: Pick<Props, "params">) {
  await appUser();
  const { programId } = await params;
  if (!z.guid().safeParse(programId).success) notFound();
  const t = await getTranslations("cms");
  const access = await getCmsAccess();
  if (!access.canEdit) return <CmsNoAccess />;
  const program = await getCmsProgram(programId, await getLocale());
  if (!program) notFound();
  const [images, versions] = await Promise.all([getMediaLibrary("image"), getVersions("program", program.id)]);
  return (
    <>
      <BackLink href="/admin/content" label={t("backToPrograms")} />
      <PageHeader title={program.title ?? program.slug} description={program.slug} />
      <div className="mb-6 flex flex-wrap items-center gap-2">
        <StatusControls
          entity="program"
          id={program.id}
          status={program.status}
          canPublish={access.canPublish}
          afterDelete="/admin/content"
        />
        {program.status === "published" ? (
          <Button asChild size="sm" variant="ghost">
            <Link href={`/programs/${program.slug}`}>
              <Eye aria-hidden />
              {t("preview")}
            </Link>
          </Button>
        ) : null}
      </div>
      <div className="grid gap-8 xl:grid-cols-[1fr_24rem] xl:items-start">
        <ProgramForm program={program} images={images} />
        <div className="flex flex-col gap-8">
          <section aria-labelledby="modules-title" className="flex flex-col gap-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h2 id="modules-title" className="text-h3">
                {t("modulesTitle", { count: program.modules.length })}
              </h2>
              <Button asChild size="sm" variant="accent">
                <Link href={`/admin/content/programs/${program.id}/modules/new`}>
                  <Plus aria-hidden />
                  {t("newModule")}
                </Link>
              </Button>
            </div>
            <ModuleList programId={program.id} modules={program.modules} />
          </section>
          <VersionList versions={versions} />
        </div>
      </div>
    </>
  );
}
