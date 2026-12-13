import { Suspense } from "react";
import { notFound } from "next/navigation";
import { getTranslations } from "next-intl/server";
import { z } from "zod";
import { PageSkeleton } from "@/components/layout/page-skeleton";
import { PageHeader } from "@/features/app/components/page-header";
import { BackLink } from "@/features/growth/components/back-link";
import { ResultEditor } from "@/features/projects/components/results";
import { getProject } from "@/features/projects/queries";

type Props = PageProps<"/[locale]/projects/[projectId]/results/new">;

export default async function NewResultPage({ params }: Props) {
  const t = await getTranslations("common");
  return (
    <Suspense fallback={<PageSkeleton label={t("loading")} />}>
      <NewResult params={params} />
    </Suspense>
  );
}

async function NewResult({ params }: Pick<Props, "params">) {
  const { projectId } = await params;
  if (!z.uuid().safeParse(projectId).success) notFound();
  const t = await getTranslations("projects");
  const project = await getProject(projectId);
  if (!project || project.status === "archived") notFound();
  return (
    <div className="mx-auto flex w-full max-w-2xl flex-col gap-6">
      <div>
        <BackLink href={`/projects/${projectId}?tab=results`} label={t("backToProject", { title: project.title })} />
        <PageHeader title={t("results.newTitle")} description={t("results.newText")} />
      </div>
      <ResultEditor projectId={projectId} teams={project.teams} isLead={project.role === "lead"} />
    </div>
  );
}
