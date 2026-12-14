import { Suspense } from "react";
import { notFound } from "next/navigation";
import { getLocale, getTranslations } from "next-intl/server";
import { z } from "zod";
import { PageSkeleton } from "@/components/layout/page-skeleton";
import { PageHeader } from "@/features/app/components/page-header";
import { ModuleForm } from "@/features/cms/components/forms";
import { CmsNoAccess } from "@/features/cms/components/no-access";
import { getCmsAccess, getCmsProgram } from "@/features/cms/queries";
import { BackLink } from "@/features/growth/components/back-link";
import { appUser } from "@/lib/auth/session";

type Props = PageProps<"/[locale]/admin/content/programs/[programId]/modules/new">;

export default async function NewModulePage({ params }: Props) {
  const t = await getTranslations("common");
  return (
    <Suspense fallback={<PageSkeleton label={t("loading")} />}>
      <NewModule params={params} />
    </Suspense>
  );
}

async function NewModule({ params }: Pick<Props, "params">) {
  await appUser();
  const { programId } = await params;
  if (!z.uuid().safeParse(programId).success) notFound();
  const t = await getTranslations("cms");
  if (!(await getCmsAccess()).canEdit) return <CmsNoAccess />;
  const program = await getCmsProgram(programId, await getLocale());
  if (!program) notFound();
  return (
    <>
      <BackLink href={`/admin/content/programs/${program.id}`} label={program.title ?? program.slug} />
      <PageHeader title={t("newModule")} description={t("newModuleText")} />
      <ModuleForm programId={program.id} />
    </>
  );
}
