import { Suspense } from "react";
import { getTranslations } from "next-intl/server";
import { School } from "lucide-react";
import { locale as rootLocale } from "next/root-params";
import { PageSkeleton } from "@/components/layout/page-skeleton";
import { EmptyState } from "@/components/ui/empty-state";
import { PageHeader } from "@/features/app/components/page-header";
import { BackLink } from "@/features/growth/components/back-link";
import { ProjectCreateForm } from "@/features/projects/components/project-form";
import { getProjectContexts } from "@/features/projects/queries";
import { requireRole } from "@/lib/auth/session";

type Props = PageProps<"/[locale]/projects/new">;

export default async function NewProjectPage({ searchParams }: Props) {
  const t = await getTranslations("common");
  return (
    <Suspense fallback={<PageSkeleton label={t("loading")} />}>
      <NewProject searchParams={searchParams} />
    </Suspense>
  );
}

/** Neues Projekt – nur Lehrkräfte, für eigene Klassen oder die eigene Schule. */
async function NewProject({ searchParams }: Pick<Props, "searchParams">) {
  await requireRole(await rootLocale(), ["teacher"], "/projects/new");
  const sp = await searchParams;
  const t = await getTranslations("projects");
  const contexts = await getProjectContexts();
  const initialClassId = typeof sp.class === "string" ? sp.class : undefined;
  return (
    <div className="mx-auto flex w-full max-w-2xl flex-col gap-6">
      <div>
        <BackLink href="/projects" label={t("backToProjects")} />
        <PageHeader title={t("newTitle")} description={t("newText")} />
      </div>
      {contexts.schools.length === 0 ? (
        <EmptyState icon={<School />} title={t("noSchoolTitle")} description={t("noSchoolText")} />
      ) : (
        <ProjectCreateForm contexts={contexts} initialClassId={initialClassId} />
      )}
    </div>
  );
}
