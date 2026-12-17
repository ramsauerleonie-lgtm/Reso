import { Suspense } from "react";
import { notFound } from "next/navigation";
import { Eye } from "lucide-react";
import { getLocale, getTranslations } from "next-intl/server";
import { z } from "zod";
import { Link } from "@/i18n/navigation";
import { PageSkeleton } from "@/components/layout/page-skeleton";
import { Button } from "@/components/ui/button";
import { PageHeader } from "@/features/app/components/page-header";
import { ExerciseManager } from "@/features/cms/components/exercise-builder";
import { ContentForm } from "@/features/cms/components/forms";
import { VersionList } from "@/features/cms/components/lists";
import { CmsNoAccess } from "@/features/cms/components/no-access";
import { StatusControls } from "@/features/cms/components/status-controls";
import { getCmsAccess, getCmsContent, getMediaLibrary, getVersions } from "@/features/cms/queries";
import { EXERCISE_KINDS, type CmsLocale } from "@/features/cms/schemas";
import { BackLink } from "@/features/growth/components/back-link";
import { appUser } from "@/lib/auth/session";

type Props = PageProps<"/[locale]/admin/content/contents/[contentId]">;

export default async function CmsContentPage({ params }: Props) {
  const t = await getTranslations("common");
  return (
    <Suspense fallback={<PageSkeleton label={t("loading")} />}>
      <CmsContent params={params} />
    </Suspense>
  );
}

async function CmsContent({ params }: Pick<Props, "params">) {
  await appUser();
  const { contentId } = await params;
  if (!z.guid().safeParse(contentId).success) notFound();
  const t = await getTranslations("cms");
  const access = await getCmsAccess();
  if (!access.canEdit) return <CmsNoAccess />;
  const locale = await getLocale();
  const content = await getCmsContent(contentId, locale);
  if (!content) notFound();
  const [library, versions] = await Promise.all([getMediaLibrary(), getVersions("content", content.id)]);
  return (
    <>
      <BackLink
        href={`/admin/content/modules/${content.moduleId}`}
        label={`${t("modulePrefix", { n: content.modulePosition })} ${content.moduleTitle ?? ""}`.trim()}
      />
      <PageHeader title={content.title ?? t("untitled")} description={content.programTitle ?? undefined} />
      <div className="mb-6 flex flex-wrap items-center gap-2">
        <StatusControls
          entity="content"
          id={content.id}
          status={content.status}
          canPublish={access.canPublish}
          afterDelete={`/admin/content/modules/${content.moduleId}`}
        />
        {content.audience === "learner" ? (
          <Button asChild size="sm" variant="ghost">
            <Link href={`/programs/${content.programSlug}/modules/${content.modulePosition}/${content.id}`}>
              <Eye aria-hidden />
              {t("preview")}
            </Link>
          </Button>
        ) : null}
      </div>
      <div className="grid gap-8 xl:grid-cols-[1fr_24rem] xl:items-start">
        <div className="flex flex-col gap-8">
          <ContentForm moduleId={content.moduleId} content={content} library={library} />
          {EXERCISE_KINDS.includes(content.kind) ? (
            <ExerciseManager contentId={content.id} exercises={content.exercises} locale={locale as CmsLocale} />
          ) : null}
        </div>
        <VersionList versions={versions} />
      </div>
    </>
  );
}
