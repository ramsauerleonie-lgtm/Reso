"use client";

import { useState } from "react";
import { useFormatter, useTranslations } from "next-intl";
import { CalendarDays, Check, Circle, CircleDot, Flag, MessageSquare, Pencil, Plus, Trash2 } from "lucide-react";
import { Link } from "@/i18n/navigation";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { ConfirmDialog, Dialog, DialogContent, DialogTrigger } from "@/components/ui/dialog";
import { TextAreaField, TextField } from "@/components/ui/field";
import { Progress } from "@/components/ui/progress";
import { Segmented } from "@/components/ui/segmented";
import {
  deleteMilestoneAction,
  deleteTaskAction,
  saveMilestoneAction,
  saveTaskAction,
  setMilestoneDoneAction,
  setTaskStatusAction,
} from "../actions";
import type { Milestone, ProjectDetail, ProjectTask } from "../queries";
import { LIMITS, TASK_STATUSES, taskProgress, type TaskStatus } from "../schemas";
import { SelectField, dateOrNull, useProjectAction } from "./client-kit";

const STATUS_ICONS = { todo: Circle, doing: CircleDot, done: Check } as const;

function TaskForm({ project, task, onDone }: { project: ProjectDetail; task?: ProjectTask; onDone: () => void }) {
  const t = useTranslations("projects.tasks");
  const tc = useTranslations("common");
  const [title, setTitle] = useState(task?.title ?? "");
  const [description, setDescription] = useState(task?.description ?? "");
  const [teamId, setTeamId] = useState(task?.teamId ?? "");
  const [assigneeId, setAssigneeId] = useState(task?.assigneeId ?? "");
  const [milestoneId, setMilestoneId] = useState(task?.milestoneId ?? "");
  const [dueOn, setDueOn] = useState(task?.dueOn ?? "");
  const { run, pending } = useProjectAction();
  return (
    <form
      className="flex flex-col gap-4"
      onSubmit={(e) => {
        e.preventDefault();
        run(
          () =>
            saveTaskAction({
              projectId: project.id,
              taskId: task?.id ?? null,
              title,
              description,
              teamId: teamId || null,
              assigneeId: assigneeId || null,
              milestoneId: milestoneId || null,
              dueOn: dateOrNull(dueOn),
            }),
          { success: t("saved"), onDone },
        );
      }}
    >
      <TextField
        label={t("title")}
        required
        maxLength={LIMITS.taskTitle}
        value={title}
        onChange={(e) => setTitle(e.target.value)}
      />
      <TextAreaField
        label={t("description")}
        optionalLabel={tc("optional")}
        maxLength={LIMITS.taskDescription}
        rows={3}
        value={description}
        onChange={(e) => setDescription(e.target.value)}
      />
      <SelectField
        label={t("assignee")}
        value={assigneeId}
        onChange={setAssigneeId}
        options={[
          { value: "", label: t("unassigned") },
          ...project.members.map((m) => ({ value: m.userId, label: m.isMe ? t("me") : (m.name ?? t("unknown")) })),
        ]}
      />
      {project.teams.length ? (
        <SelectField
          label={t("team")}
          value={teamId}
          onChange={setTeamId}
          options={[{ value: "", label: t("noTeam") }, ...project.teams.map((g) => ({ value: g.id, label: g.name }))]}
        />
      ) : null}
      {project.milestones.length ? (
        <SelectField
          label={t("milestone")}
          value={milestoneId}
          onChange={setMilestoneId}
          options={[
            { value: "", label: t("noMilestone") },
            ...project.milestones.map((m) => ({ value: m.id, label: m.title })),
          ]}
        />
      ) : null}
      <TextField
        type="date"
        label={t("dueOn")}
        optionalLabel={tc("optional")}
        value={dueOn}
        onChange={(e) => setDueOn(e.target.value)}
      />
      <Button type="submit" variant="accent" loading={pending} loadingLabel={tc("loading")}>
        {tc("save")}
      </Button>
    </form>
  );
}

function TaskDialog({
  project,
  task,
  trigger,
}: {
  project: ProjectDetail;
  task?: ProjectTask;
  trigger: React.ReactNode;
}) {
  const t = useTranslations("projects.tasks");
  const tc = useTranslations("common");
  const [open, setOpen] = useState(false);
  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>{trigger}</DialogTrigger>
      <DialogContent title={task ? t("editTitle") : t("newTitle")} closeLabel={tc("close")}>
        <TaskForm project={project} task={task} onDone={() => setOpen(false)} />
      </DialogContent>
    </Dialog>
  );
}

function TaskItem({ project, task }: { project: ProjectDetail; task: ProjectTask }) {
  const t = useTranslations("projects.tasks");
  const tc = useTranslations("common");
  const format = useFormatter();
  const { run, pending } = useProjectAction();
  const team = project.teams.find((g) => g.id === task.teamId);
  const milestone = project.milestones.find((m) => m.id === task.milestoneId);
  const Icon = STATUS_ICONS[task.status];
  const closed = project.status === "archived";
  return (
    <li className="flex flex-col gap-3 rounded-lg border border-border bg-surface p-4">
      <div className="flex items-start gap-3">
        <Icon
          aria-hidden
          className={task.status === "done" ? "mt-0.5 size-5 text-success" : "mt-0.5 size-5 text-muted"}
        />
        <div className="flex min-w-0 flex-1 flex-col gap-1">
          <p className={task.status === "done" ? "font-medium text-muted line-through" : "font-medium text-foreground"}>
            {task.title}
          </p>
          {task.description ? (
            <p className="whitespace-pre-line break-words text-small text-body">{task.description}</p>
          ) : null}
          <p className="flex flex-wrap gap-x-3 gap-y-1 text-caption text-muted">
            <span>{task.assigneeName ? t("assignedTo", { name: task.assigneeName }) : t("unassigned")}</span>
            {team ? <span>{t("teamLabel", { name: team.name })}</span> : null}
            {milestone ? (
              <span className="inline-flex items-center gap-1">
                <Flag aria-hidden className="size-3.5" />
                {milestone.title}
              </span>
            ) : null}
            {task.dueOn ? (
              <span className="inline-flex items-center gap-1">
                <CalendarDays aria-hidden className="size-3.5" />
                {format.dateTime(new Date(task.dueOn), { dateStyle: "medium" })}
              </span>
            ) : null}
          </p>
        </div>
      </div>
      <div className="flex flex-wrap items-center gap-2">
        {task.canSetStatus && !closed ? (
          <Segmented
            label={t("statusLabel", { title: task.title })}
            value={task.status}
            onChange={(v) => run(() => setTaskStatusAction(task.id, v))}
            options={TASK_STATUSES.map((s) => ({ value: s, label: t(`status.${s}`) }))}
            className="min-w-60 flex-1 sm:flex-none"
          />
        ) : (
          <Badge tone={task.status === "done" ? "success" : "neutral"}>{t(`status.${task.status}`)}</Badge>
        )}
        <Button variant="ghost" size="sm" asChild>
          <Link href={`/projects/${project.id}?tab=exchange&task=${task.id}`}>
            <MessageSquare aria-hidden />
            {t("comments", { count: task.comments })}
          </Link>
        </Button>
        {task.canEdit && !closed ? (
          <>
            <TaskDialog
              project={project}
              task={task}
              trigger={
                <Button variant="ghost" size="sm" aria-label={t("editLabel", { title: task.title })}>
                  <Pencil aria-hidden />
                  {t("edit")}
                </Button>
              }
            />
            <ConfirmDialog
              trigger={
                <Button
                  variant="ghost"
                  size="sm"
                  aria-label={t("deleteLabel", { title: task.title })}
                  disabled={pending}
                >
                  <Trash2 aria-hidden />
                  {t("delete")}
                </Button>
              }
              title={t("deleteTitle")}
              description={t("deleteText")}
              confirmLabel={t("delete")}
              cancelLabel={tc("cancel")}
              onConfirm={() => run(() => deleteTaskAction(task.id), { success: t("deleted") })}
            />
          </>
        ) : null}
      </div>
    </li>
  );
}

/** Aufgabenliste mit Filter „Alle | Meine | Offen“; Status setzen dürfen Zuständige bzw. Team. */
export function TaskBoard({ project }: { project: ProjectDetail }) {
  const t = useTranslations("projects.tasks");
  const [filter, setFilter] = useState<"all" | "mine" | "open">("all");
  const me = project.members.find((m) => m.isMe)?.userId;
  const writable = project.status !== "archived" && (project.status !== "completed" || project.role === "lead");
  const tasks = project.tasks.filter((task) =>
    filter === "mine" ? task.assigneeId === me : filter === "open" ? task.status !== "done" : true,
  );
  const groups: { status: TaskStatus; items: ProjectTask[] }[] = TASK_STATUSES.map((s) => ({
    status: s,
    items: tasks.filter((task) => task.status === s),
  }));
  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <Segmented
          label={t("filterLabel")}
          value={filter}
          onChange={(v) => setFilter(v as typeof filter)}
          options={[
            { value: "all", label: t("filterAll") },
            { value: "mine", label: t("filterMine") },
            { value: "open", label: t("filterOpen") },
          ]}
          className="w-full sm:w-auto"
        />
        {writable ? (
          <TaskDialog
            project={project}
            trigger={
              <Button variant="accent">
                <Plus aria-hidden />
                {t("new")}
              </Button>
            }
          />
        ) : null}
      </div>
      {tasks.length === 0 ? (
        <p className="rounded-lg border border-dashed border-border-strong p-6 text-center text-small text-muted">
          {project.tasks.length ? t("emptyFiltered") : t("empty")}
        </p>
      ) : (
        groups.map((g) =>
          g.items.length ? (
            <section key={g.status} aria-labelledby={`tasks-${g.status}`} className="flex flex-col gap-2">
              <h3 id={`tasks-${g.status}`} className="text-h3">
                {t(`groups.${g.status}`)} <span className="text-muted">({g.items.length})</span>
              </h3>
              <ul className="flex flex-col gap-2">
                {g.items.map((task) => (
                  <TaskItem key={task.id} project={project} task={task} />
                ))}
              </ul>
            </section>
          ) : null,
        )
      )}
    </div>
  );
}

function MilestoneForm({
  projectId,
  milestone,
  onDone,
}: {
  projectId: string;
  milestone?: Milestone;
  onDone?: () => void;
}) {
  const t = useTranslations("projects.milestones");
  const tc = useTranslations("common");
  const [title, setTitle] = useState(milestone?.title ?? "");
  const [dueOn, setDueOn] = useState(milestone?.dueOn ?? "");
  const { run, pending } = useProjectAction();
  return (
    <form
      className="flex flex-col gap-3 sm:flex-row sm:items-end"
      onSubmit={(e) => {
        e.preventDefault();
        run(
          () => saveMilestoneAction({ projectId, milestoneId: milestone?.id ?? null, title, dueOn: dateOrNull(dueOn) }),
          {
            success: t("saved"),
            onDone: () => {
              if (!milestone) {
                setTitle("");
                setDueOn("");
              }
              onDone?.();
            },
          },
        );
      }}
    >
      <TextField
        label={t("title")}
        required
        maxLength={LIMITS.milestoneTitle}
        value={title}
        onChange={(e) => setTitle(e.target.value)}
        className="flex-1"
      />
      <TextField
        type="date"
        label={t("dueOn")}
        optionalLabel={tc("optional")}
        value={dueOn}
        onChange={(e) => setDueOn(e.target.value)}
      />
      <Button type="submit" variant="secondary" loading={pending} loadingLabel={tc("loading")}>
        {milestone ? tc("save") : t("add")}
      </Button>
    </form>
  );
}

/** Meilensteine mit Fortschritt aus zugeordneten Aufgaben; pflegen nur Projektlehrkräfte. */
export function Milestones({ project }: { project: ProjectDetail }) {
  const t = useTranslations("projects.milestones");
  const tc = useTranslations("common");
  const format = useFormatter();
  const { run } = useProjectAction();
  const isLead = project.role === "lead" && project.status !== "archived";
  return (
    <div className="flex flex-col gap-3">
      {project.milestones.length === 0 ? <p className="text-small text-muted">{t("empty")}</p> : null}
      <ol className="flex flex-col gap-2">
        {project.milestones.map((m) => (
          <li key={m.id} className="flex flex-col gap-2 rounded-lg border border-border bg-surface p-4">
            <div className="flex flex-wrap items-center gap-2">
              <Flag aria-hidden className={m.doneAt ? "size-5 text-success" : "size-5 text-muted"} />
              <span className="flex-1 font-medium text-foreground">{m.title}</span>
              {m.doneAt ? <Badge tone="success">{t("reached")}</Badge> : null}
              {m.dueOn ? (
                <span className="text-caption text-muted">
                  {format.dateTime(new Date(m.dueOn), { dateStyle: "medium" })}
                </span>
              ) : null}
            </div>
            {m.tasksTotal ? (
              <Progress
                value={taskProgress(m.tasksDone, m.tasksTotal)}
                label={t("tasks", { done: m.tasksDone, total: m.tasksTotal })}
                showLabel
              />
            ) : null}
            {isLead ? (
              <div className="flex flex-wrap gap-2">
                <Button
                  variant="secondary"
                  size="sm"
                  onClick={() => run(() => setMilestoneDoneAction(m.id, !m.doneAt))}
                >
                  {m.doneAt ? t("reopen") : t("markReached")}
                </Button>
                <ConfirmDialog
                  trigger={
                    <Button variant="ghost" size="sm" aria-label={t("deleteLabel", { title: m.title })}>
                      <Trash2 aria-hidden />
                      {t("delete")}
                    </Button>
                  }
                  title={t("deleteTitle")}
                  description={t("deleteText")}
                  confirmLabel={t("delete")}
                  cancelLabel={tc("cancel")}
                  onConfirm={() => run(() => deleteMilestoneAction(m.id), { success: t("deleted") })}
                />
              </div>
            ) : null}
          </li>
        ))}
      </ol>
      {isLead ? <MilestoneForm projectId={project.id} /> : null}
    </div>
  );
}
