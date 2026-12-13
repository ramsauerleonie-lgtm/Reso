import { Suspense } from "react";
import { notFound } from "next/navigation";
import { getFormatter, getTranslations } from "next-intl/server";
import { CalendarDays, Settings, Target } from "lucide-react";
import { z } from "zod";
import { Link } from "@/i18n/navigation";
import { PageSkeleton } from "@/components/layout/page-skeleton";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardTitle } from "@/components/ui/card";
import { Progress } from "@/components/ui/progress";
import { PageHeader } from "@/features/app/components/page-header";
import { BackLink } from "@/features/growth/components/back-link";
import { LinkTabs } from "@/features/growth/components/link-tabs";
import { ExchangePanel } from "@/features/projects/components/exchange";
import { PlainText, ProjectStatusBadge, THEME_ICONS } from "@/features/projects/components/project-ui";
import { ResultList } from "@/features/projects/components/results";
import { Milestones, TaskBoard } from "@/features/projects/components/tasks";
import { MaterialsPanel, TeamPanel } from "@/features/projects/components/team";
import {
  getMemberCandidates,
  getProject,
  getProjectComments,
  getProjectResults,
  type ProjectDetail,
} from "@/features/projects/queries";
import { PROJECT_TABS, isProjectTab, taskProgress, type ProjectTab } from "@/features/projects/schemas";

type Props = PageProps<"/[locale]/projects/[projectId]">;

export default async function ProjectPage({ params, searchParams }: Props) {
  const t = await getTranslations("common");
  return (
    <Suspense fallback={<PageSkeleton label={t("loading")} />}>
      <Project params={params} searchParams={searchParams} />
    </Suspense>
  );
}

async function Project({ params, searchParams }: Pick<Props, "params" | "searchParams">) {
  const { projectId } = await params;
  const sp = await searchParams;
  if (!z.uuid().safeParse(projectId).success) notFound();
  const t = await getTranslations("projects");
  const project = await getProject(projectId);
  if (!project) notFound();
  const tabParam = typeof sp.tab === "string" ? sp.tab : undefined;
  const tab: ProjectTab = isProjectTab(tabParam) ? tabParam : "overview";
  const taskParam = typeof sp.task === "string" && z.uuid().safeParse(sp.task).success ? sp.task : null;
  const task = taskParam ? project.tasks.find((x) => x.id === taskParam) : undefined;
  const Icon = THEME_ICONS[project.theme];

  return (
    <div className="flex flex-col gap-6">
      <div>
        <BackLink href="/projects" label={t("backToProjects")} />
        <PageHeader
          title={project.title}
          description={[t(`themes.${project.theme}`), project.className].filter(Boolean).join(" · ")}
          action={
            project.role === "lead" ? (
              <Button variant="secondary" size="sm" asChild>
                <Link href={`/projects/${project.id}/settings`}>
                  <Settings aria-hidden />
                  {t("settingsLink")}
                </Link>
              </Button>
            ) : undefined
          }
        />
        <div className="-mt-3 flex flex-wrap items-center gap-2">
          <Icon aria-hidden className="size-5 text-muted" />
          <ProjectStatusBadge status={project.status} />
          {project.isDemo ? <Badge tone="outline">{t("demo")}</Badge> : null}
          {project.partnered ? <Badge tone="info">{t("crossSchool")}</Badge> : null}
          {project.role === "lead" ? <Badge tone="outline">{t("roles.lead")}</Badge> : null}
        </div>
      </div>
      <div className="overflow-x-auto">
        <LinkTabs
          label={t("tabsLabel")}
          active={tab}
          tabs={PROJECT_TABS.map((key) => ({
            key,
            href: key === "overview" ? `/projects/${project.id}` : `/projects/${project.id}?tab=${key}`,
            label: t(`tabs.${key}`),
          }))}
        />
      </div>
      {tab === "overview" ? <Overview project={project} /> : null}
      {tab === "tasks" ? (
        <div className="flex flex-col gap-8">
          <TaskBoard project={project} />
          <section aria-labelledby="milestones" className="flex flex-col gap-3">
            <h2 id="milestones" className="text-h2">
              {t("milestonesTitle")}
            </h2>
            <Milestones project={project} />
          </section>
        </div>
      ) : null}
      {tab === "team" ? (
        <TeamPanel
          project={project}
          candidates={project.role === "lead" ? await getMemberCandidates(project.id) : null}
        />
      ) : null}
      {tab === "materials" ? <MaterialsPanel project={project} /> : null}
      {tab === "exchange" ? (
        <div className="flex flex-col gap-3">
          {task ? (
            <div className="flex flex-wrap items-center justify-between gap-2 rounded-md bg-surface-muted p-3">
              <p className="text-small text-foreground">{t("exchange.forTask", { title: task.title })}</p>
              <Button variant="ghost" size="sm" asChild>
                <Link href={`/projects/${project.id}?tab=exchange`}>{t("exchange.showAll")}</Link>
              </Button>
            </div>
          ) : null}
          <ExchangePanel
            project={project}
            taskId={task?.id ?? null}
            comments={await getProjectComments(project.id, task?.id ?? null)}
          />
        </div>
      ) : null}
      {tab === "results" ? (
        <ResultList
          projectId={project.id}
          results={await getProjectResults(project.id)}
          writable={project.status !== "archived" && (project.status !== "completed" || project.role === "lead")}
        />
      ) : null}
    </div>
  );
}

async function Overview({ project }: { project: ProjectDetail }) {
  const t = await getTranslations("projects");
  const format = await getFormatter();
  const done = project.tasks.filter((x) => x.status === "done").length;
  const mine = project.tasks.filter(
    (x) => x.status !== "done" && x.assigneeId && project.members.find((m) => m.isMe)?.userId === x.assigneeId,
  );
  const nextMilestone = project.milestones.find((m) => !m.doneAt);
  const date = (d: string) => format.dateTime(new Date(d), { dateStyle: "medium" });
  return (
    <div className="grid gap-4 lg:grid-cols-[2fr_1fr]">
      <div className="flex flex-col gap-4">
        <Card className="flex flex-col gap-3">
          <CardTitle>{t("overview.about")}</CardTitle>
          {project.description ? (
            <PlainText text={project.description} />
          ) : (
            <p className="text-small text-muted">{t("overview.noDescription")}</p>
          )}
          {project.goals ? (
            <div className="flex flex-col gap-1">
              <p className="flex items-center gap-2 font-medium text-foreground">
                <Target aria-hidden className="size-4" />
                {t("overview.goals")}
              </p>
              <PlainText text={project.goals} />
            </div>
          ) : null}
          {project.startsOn || project.endsOn ? (
            <p className="flex items-center gap-2 text-small text-body">
              <CalendarDays aria-hidden className="size-4" />
              {project.startsOn && project.endsOn
                ? t("overview.period", { start: date(project.startsOn), end: date(project.endsOn) })
                : project.endsOn
                  ? t("endsOn", { date: date(project.endsOn) })
                  : t("overview.startsOn", { date: date(project.startsOn!) })}
            </p>
          ) : null}
        </Card>
        <Card className="flex flex-col gap-3">
          <CardTitle>{t("overview.myTasks")}</CardTitle>
          {mine.length ? (
            <ul className="flex flex-col gap-1.5">
              {mine.map((x) => (
                <li key={x.id} className="text-small text-body">
                  {x.title}
                  {x.dueOn ? <span className="text-muted"> · {date(x.dueOn)}</span> : null}
                </li>
              ))}
            </ul>
          ) : (
            <p className="text-small text-muted">{t("overview.noMyTasks")}</p>
          )}
          <Button variant="secondary" size="sm" className="self-start" asChild>
            <Link href={`/projects/${project.id}?tab=tasks`}>{t("overview.toTasks")}</Link>
          </Button>
        </Card>
      </div>
      <div className="flex flex-col gap-4">
        <Card className="flex flex-col gap-3">
          <CardTitle>{t("overview.progress")}</CardTitle>
          {project.tasks.length ? (
            <Progress
              value={taskProgress(done, project.tasks.length)}
              label={t("tasksProgress", { done, total: project.tasks.length })}
              showLabel
            />
          ) : (
            <p className="text-small text-muted">{t("noTasksYet")}</p>
          )}
          <p className="text-caption text-muted">{t("overview.progressNote")}</p>
          {nextMilestone ? (
            <p className="text-small text-body">
              {t("overview.nextMilestone", { title: nextMilestone.title })}
              {nextMilestone.dueOn ? ` · ${date(nextMilestone.dueOn)}` : ""}
            </p>
          ) : null}
        </Card>
        <Card className="flex flex-col gap-2">
          <CardTitle>{t("overview.schools")}</CardTitle>
          <ul className="flex flex-col gap-1">
            {project.schools.map((s) => (
              <li key={s.partnershipId ?? s.id} className="flex flex-wrap items-center gap-2 text-small text-body">
                {s.name}
                {s.owner ? <Badge tone="outline">{t("overview.ownerSchool")}</Badge> : null}
                {s.status === "pending" ? <Badge tone="next">{t("partners.state.pending")}</Badge> : null}
              </li>
            ))}
          </ul>
          <p className="text-caption text-muted">{t("overview.members", { count: project.members.length })}</p>
        </Card>
      </div>
    </div>
  );
}
