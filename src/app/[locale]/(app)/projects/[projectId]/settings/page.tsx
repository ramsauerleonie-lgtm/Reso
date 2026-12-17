import { Suspense } from "react";
import { notFound } from "next/navigation";
import { getTranslations } from "next-intl/server";
import { z } from "zod";
import { PageSkeleton } from "@/components/layout/page-skeleton";
import { Card, CardTitle } from "@/components/ui/card";
import { PageHeader } from "@/features/app/components/page-header";
import { BackLink } from "@/features/growth/components/back-link";
import { ProjectEditForm } from "@/features/projects/components/project-form";
import { DeleteProject, PartnerPanel, ProjectStatusControl } from "@/features/projects/components/settings";
import { getPartnerOptions, getProject } from "@/features/projects/queries";

type Props = PageProps<"/[locale]/projects/[projectId]/settings">;

export default async function ProjectSettingsPage({ params }: Props) {
  const t = await getTranslations("common");
  return (
    <Suspense fallback={<PageSkeleton label={t("loading")} />}>
      <ProjectSettings params={params} />
    </Suspense>
  );
}

/** Einstellungen – nur Projektlehrkräfte; Status, Partner und Löschen nur Trägerschule. */
async function ProjectSettings({ params }: Pick<Props, "params">) {
  const { projectId } = await params;
  if (!z.guid().safeParse(projectId).success) notFound();
  const t = await getTranslations("projects");
  const project = await getProject(projectId);
  if (!project || project.role !== "lead") notFound();
  const options = project.isOwnerLead ? await getPartnerOptions(projectId) : [];
  return (
    <div className="mx-auto flex w-full max-w-2xl flex-col gap-6">
      <div>
        <BackLink href={`/projects/${projectId}`} label={t("backToProject", { title: project.title })} />
        <PageHeader title={t("settings.title")} description={project.title} />
      </div>
      <Card className="flex flex-col gap-4">
        <CardTitle>{t("settings.details")}</CardTitle>
        <ProjectEditForm project={project} />
      </Card>
      {project.isOwnerLead ? (
        <Card className="flex flex-col gap-4">
          <CardTitle>{t("settings.statusTitle")}</CardTitle>
          <ProjectStatusControl projectId={projectId} status={project.status} />
        </Card>
      ) : null}
      <Card className="flex flex-col gap-4">
        <CardTitle>{t("partners.title")}</CardTitle>
        <PartnerPanel
          projectId={projectId}
          schools={project.schools}
          options={options}
          canInvite={project.isOwnerLead && !project.isDemo}
        />
      </Card>
      {project.isOwnerLead ? (
        <Card className="flex flex-col gap-3 border-danger/40">
          <CardTitle>{t("settings.dangerTitle")}</CardTitle>
          <p className="text-small text-body">{t("settings.dangerText")}</p>
          <DeleteProject projectId={projectId} title={project.title} />
        </Card>
      ) : null}
    </div>
  );
}
