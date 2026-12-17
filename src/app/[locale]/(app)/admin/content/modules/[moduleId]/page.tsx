import { Suspense } from "react";
import { notFound } from "next/navigation";
import { Eye, Plus } from "lucide-react";
import { getLocale, getTranslations } from "next-intl/server";
import { z } from "zod";
import { Link } from "@/i18n/navigation";
import { PageSkeleton } from "@/components/layout/page-skeleton";
import { Button } from "@/components/ui/button";
import { PageHeader } from "@/features/app/components/page-header";
import { ModuleForm } from "@/features/cms/components/forms";
import { ContentList, VersionList } from "@/features/cms/components/lists";
import { CmsNoAccess } from "@/features/cms/components/no-access";
import { StatusControls } from "@/features/cms/components/status-controls";
import { getCmsAccess, getCmsModule, getVersions } from "@/features/cms/queries";
import { BackLink } from "@/features/growth/components/back-link";
import { appUser } from "@/lib/auth/session";

type Props = PageProps<"/[locale]/admin/content/modules/[moduleId]">;

export default async function CmsModulePage({ params }: Props) {
  const t = await getTranslations("common");
  return (
    <Suspense fallback={<PageSkeleton label={t("loading")} />}>
      <CmsModule params={params} />
    </Suspense>
  );
}

async function CmsModule({ params }: Pick<Props, "params">) {
  await appUser();
  const { moduleId } = await params;
  if (!z.guid().safeParse(moduleId).success) notFound();
  const t = await getTranslations("cms");
  const access = await getCmsAccess();
  if (!access.canEdit) return <CmsNoAccess />;
  const mod = await getCmsModule(moduleId, await getLocale());
  if (!mod) notFound();
  const versions = await getVersions("module", mod.id);
  return (
    <>
      <BackLink href={`/admin/content/programs/${mod.programId}`} label={mod.programTitle ?? mod.programSlug} />
      <PageHeader
        title={`${t("modulePrefix", { n: mod.position })} ${mod.title ?? ""}`.trim()}
        description={mod.programTitle ?? undefined}
      />
      <div className="mb-6 flex flex-wrap items-center gap-2">
        <StatusControls
          entity="module"
          id={mod.id}
          status={mod.status}
          canPublish={access.canPublish}
          afterDelete={`/admin/content/programs/${mod.programId}`}
        />
        <Button asChild size="sm" variant="ghost">
          <Link href={`/programs/${mod.programSlug}/modules/${mod.position}`}>
            <Eye aria-hidden />
            {t("preview")}
          </Link>
        </Button>
      </div>
      <div className="grid gap-8 xl:grid-cols-[1fr_24rem] xl:items-start">
        <ModuleForm programId={mod.programId} module={mod} />
        <div className="flex flex-col gap-8">
          <section aria-labelledby="contents-title" className="flex flex-col gap-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h2 id="contents-title" className="text-h3">
                {t("contentsTitle", { count: mod.contents.length })}
              </h2>
              <Button asChild size="sm" variant="accent">
                <Link href={`/admin/content/modules/${mod.id}/contents/new`}>
                  <Plus aria-hidden />
                  {t("newContent")}
                </Link>
              </Button>
            </div>
            <ContentList moduleId={mod.id} contents={mod.contents} />
          </section>
          <VersionList versions={versions} />
        </div>
      </div>
    </>
  );
}
