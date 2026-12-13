import { Suspense } from "react";
import { getFormatter, getTranslations } from "next-intl/server";
import { FolderKanban, Lightbulb, Plus } from "lucide-react";
import { Link } from "@/i18n/navigation";
import { PageSkeleton } from "@/components/layout/page-skeleton";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { EmptyState } from "@/components/ui/empty-state";
import { PageHeader } from "@/features/app/components/page-header";
import { ProjectCard } from "@/features/projects/components/project-ui";
import { getMyProjects, getSharedResults } from "@/features/projects/queries";
import { appUser } from "@/lib/auth/session";

export default async function ProjectsPage() {
  const t = await getTranslations("common");
  return (
    <Suspense fallback={<PageSkeleton label={t("loading")} />}>
      <Projects />
    </Suspense>
  );
}

/** Meine Projekte (Master-Prompt §29) und freigegebene Ergebnisse aus Klasse/Schule. */
async function Projects() {
  const user = await appUser();
  const t = await getTranslations("projects");
  const format = await getFormatter();
  const [projects, shared] = await Promise.all([getMyProjects(), getSharedResults()]);
  const isTeacher = user.roles.includes("teacher");
  const isStudent = user.accountKind === "student";
  const current = projects.filter((p) => p.status === "planning" || p.status === "active");
  const past = projects.filter((p) => p.status === "completed" || p.status === "archived");

  return (
    <div className="flex flex-col gap-6">
      <PageHeader
        title={t("title")}
        description={t("subtitle")}
        action={
          isTeacher ? (
            <Button variant="primary" size="sm" asChild>
              <Link href="/projects/new">
                <Plus aria-hidden />
                {t("new")}
              </Link>
            </Button>
          ) : undefined
        }
      />
      {isStudent || isTeacher ? (
        <nav aria-label={t("quickLinks")} className="flex flex-wrap gap-2">
          <Button variant="secondary" size="sm" asChild>
            <Link href="/projects/ideas">
              <Lightbulb aria-hidden />
              {isTeacher ? t("ideasTeacherLink") : t("ideasLink")}
            </Link>
          </Button>
        </nav>
      ) : null}

      <section aria-labelledby="projects-current" className="flex flex-col gap-3">
        <h2 id="projects-current" className="text-h2">
          {t("current")}
        </h2>
        {current.length === 0 ? (
          <EmptyState
            icon={<FolderKanban />}
            title={t("emptyTitle")}
            description={isTeacher ? t("emptyTeacher") : t("emptyText")}
          />
        ) : (
          <ul className="grid gap-3 md:grid-cols-2">
            {current.map((p) => (
              <li key={p.id}>
                <ProjectCard project={p} />
              </li>
            ))}
          </ul>
        )}
      </section>

      {past.length ? (
        <section aria-labelledby="projects-past" className="flex flex-col gap-3">
          <h2 id="projects-past" className="text-h2">
            {t("past")}
          </h2>
          <ul className="grid gap-3 md:grid-cols-2">
            {past.map((p) => (
              <li key={p.id}>
                <ProjectCard project={p} />
              </li>
            ))}
          </ul>
        </section>
      ) : null}

      {shared.length ? (
        <section aria-labelledby="projects-shared" className="flex flex-col gap-3">
          <h2 id="projects-shared" className="text-h2">
            {t("sharedTitle")}
          </h2>
          <p className="text-small text-body">{t("sharedText")}</p>
          <ul className="grid gap-3 md:grid-cols-2">
            {shared.map((r) => (
              <li key={r.id}>
                <Link
                  href={`/projects/results/${r.id}`}
                  className="flex h-full flex-col gap-2 rounded-lg border border-border bg-surface p-4 shadow-card hover:border-border-strong focus-visible:outline-2 focus-visible:outline-ring"
                >
                  <span className="flex flex-wrap gap-2">
                    <Badge tone="outline">{t(`results.kinds.${r.kind}`)}</Badge>
                    <Badge tone="info">{t(`results.visibility.${r.visibility}`)}</Badge>
                  </span>
                  <span className="font-semibold text-foreground">{r.title}</span>
                  <span className="text-small text-body">
                    {r.projectTitle}
                    {r.teamName ? ` · ${r.teamName}` : ""}
                  </span>
                  {r.sharedAt ? (
                    <span className="text-caption text-muted">
                      {format.dateTime(new Date(r.sharedAt), { dateStyle: "medium" })}
                    </span>
                  ) : null}
                </Link>
              </li>
            ))}
          </ul>
        </section>
      ) : null}
      <p className="text-small text-body">{t("safetyNote")}</p>
    </div>
  );
}
