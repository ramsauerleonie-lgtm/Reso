import { Suspense } from "react";
import { notFound } from "next/navigation";
import { getTranslations } from "next-intl/server";
import { z } from "zod";
import { PageSkeleton } from "@/components/layout/page-skeleton";
import { PageHeader } from "@/features/app/components/page-header";
import { BackLink } from "@/features/growth/components/back-link";
import { ResultEditor } from "@/features/projects/components/results";
import { getProject, getResult } from "@/features/projects/queries";

type Props = PageProps<"/[locale]/projects/results/[resultId]/edit">;

export default async function EditResultPage({ params }: Props) {
  const t = await getTranslations("common");
  return (
    <Suspense fallback={<PageSkeleton label={t("loading")} />}>
      <EditResult params={params} />
    </Suspense>
  );
}

async function EditResult({ params }: Pick<Props, "params">) {
  const { resultId } = await params;
  if (!z.guid().safeParse(resultId).success) notFound();
  const t = await getTranslations("projects");
  const result = await getResult(resultId);
  if (!result || !result.canEdit) notFound();
  const project = await getProject(result.projectId);
  if (!project) notFound();
  return (
    <div className="mx-auto flex w-full max-w-2xl flex-col gap-6">
      <div>
        <BackLink href={`/projects/results/${resultId}`} label={t("results.backToResult", { title: result.title })} />
        <PageHeader title={t("results.editTitle")} description={project.title} />
      </div>
      <ResultEditor projectId={project.id} teams={project.teams} result={result} isLead={result.isLead} />
    </div>
  );
}
