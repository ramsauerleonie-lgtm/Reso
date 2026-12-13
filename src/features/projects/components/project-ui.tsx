import {
  Brush,
  ChevronRight,
  Handshake,
  Heart,
  Leaf,
  Lightbulb,
  Smile,
  Sparkles,
  Users,
  UsersRound,
  type LucideIcon,
} from "lucide-react";
import { useFormatter, useTranslations } from "next-intl";
import { Link } from "@/i18n/navigation";
import { Badge } from "@/components/ui/badge";
import { Progress } from "@/components/ui/progress";
import type { ProjectListItem } from "../queries";
import { taskProgress, type ProjectStatus, type Theme } from "../schemas";

export const THEME_ICONS: Record<Theme, LucideIcon> = {
  community: UsersRound,
  appreciation: Heart,
  sustainability: Leaf,
  generations: Handshake,
  creativity: Brush,
  joy: Smile,
  teamwork: Users,
  social: Sparkles,
  other: Lightbulb,
};

export function ProjectStatusBadge({ status }: { status: ProjectStatus }) {
  const t = useTranslations("projects.status");
  const tone = status === "active" ? "info" : status === "completed" ? "success" : "neutral";
  return <Badge tone={tone}>{t(status)}</Badge>;
}

/** Kachel in „Meine Projekte“ – Fortschritt nur aus Aufgaben, kein Vergleich zwischen Personen. */
export function ProjectCard({ project }: { project: ProjectListItem }) {
  const t = useTranslations("projects");
  const format = useFormatter();
  const Icon = THEME_ICONS[project.theme];
  const percent = taskProgress(project.tasksDone, project.tasksTotal);
  return (
    <Link
      href={`/projects/${project.id}`}
      className="flex h-full items-start gap-4 rounded-lg border border-border bg-surface p-4 shadow-card transition-colors hover:border-border-strong focus-visible:outline-2 focus-visible:outline-ring"
    >
      <span className="grid size-12 shrink-0 place-items-center rounded-md bg-surface-selected text-foreground">
        <Icon aria-hidden className="size-6" strokeWidth={1.75} />
      </span>
      <span className="flex min-w-0 flex-1 flex-col gap-2">
        <span className="flex flex-wrap items-center gap-2">
          <span className="font-semibold text-foreground">{project.title}</span>
          <ProjectStatusBadge status={project.status} />
          {project.role === "lead" ? <Badge tone="outline">{t("roles.lead")}</Badge> : null}
        </span>
        <span className="text-small text-body">
          {t(`themes.${project.theme}`)}
          {project.className ? ` · ${project.className}` : ""}
          {project.partnerCount ? ` · ${t("partnerCount", { count: project.partnerCount })}` : ""}
          {!project.isOwnerSchool ? ` · ${project.schoolName}` : ""}
        </span>
        {project.tasksTotal ? (
          <Progress
            value={percent}
            label={t("tasksProgress", { done: project.tasksDone, total: project.tasksTotal })}
            showLabel
          />
        ) : (
          <span className="text-caption text-muted">{t("noTasksYet")}</span>
        )}
        <span className="flex flex-wrap gap-x-3 text-caption text-muted">
          {project.myOpenTasks ? <span>{t("myOpenTasks", { count: project.myOpenTasks })}</span> : null}
          {project.endsOn ? (
            <span>{t("endsOn", { date: format.dateTime(new Date(project.endsOn), { dateStyle: "medium" }) })}</span>
          ) : null}
        </span>
      </span>
      <ChevronRight aria-hidden className="size-5 shrink-0 self-center text-muted" />
    </Link>
  );
}

/** Mehrzeiliger Text ohne HTML-Interpretation. */
export function PlainText({ text, className }: { text: string; className?: string }) {
  return <p className={className ?? "whitespace-pre-line break-words text-body"}>{text}</p>;
}
