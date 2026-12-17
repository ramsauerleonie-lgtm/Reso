import { Suspense } from "react";
import { notFound } from "next/navigation";
import { getLocale, getTranslations } from "next-intl/server";
import { z } from "zod";
import { PageSkeleton } from "@/components/layout/page-skeleton";
import { PageHeader } from "@/features/app/components/page-header";
import { ContentForm } from "@/features/cms/components/forms";
import { CmsNoAccess } from "@/features/cms/components/no-access";
import { getCmsAccess, getCmsModule, getMediaLibrary } from "@/features/cms/queries";
import { BackLink } from "@/features/growth/components/back-link";
import { appUser } from "@/lib/auth/session";

type Props = PageProps<"/[locale]/admin/content/modules/[moduleId]/contents/new">;

export default async function NewContentPage({ params }: Props) {
  const t = await getTranslations("common");
  return (
    <Suspense fallback={<PageSkeleton label={t("loading")} />}>
      <NewContent params={params} />
    </Suspense>
  );
}

async function NewContent({ params }: Pick<Props, "params">) {
  await appUser();
  const { moduleId } = await params;
  if (!z.guid().safeParse(moduleId).success) notFound();
  const t = await getTranslations("cms");
  if (!(await getCmsAccess()).canEdit) return <CmsNoAccess />;
  const mod = await getCmsModule(moduleId, await getLocale());
  if (!mod) notFound();
  const library = await getMediaLibrary();
  return (
    <>
      <BackLink
        href={`/admin/content/modules/${mod.id}`}
        label={`${t("modulePrefix", { n: mod.position })} ${mod.title ?? ""}`.trim()}
      />
      <PageHeader title={t("newContent")} description={t("newContentText")} />
      <ContentForm moduleId={mod.id} library={library} />
    </>
  );
}
