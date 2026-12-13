"use client";

import { useState } from "react";
import { useFormatter, useTranslations } from "next-intl";
import { Check, EyeOff, Megaphone, RotateCcw, Trash2 } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { ConfirmDialog } from "@/components/ui/dialog";
import { TextAreaField } from "@/components/ui/field";
import { Switch } from "@/components/ui/switch";
import { addCommentAction, deleteCommentAction, moderateCommentAction } from "../actions";
import type { ProjectComment, ProjectDetail } from "../queries";
import { LIMITS } from "../schemas";
import { useProjectAction } from "./client-kit";

function Composer({ project, taskId }: { project: ProjectDetail; taskId: string | null }) {
  const t = useTranslations("projects.exchange");
  const tc = useTranslations("common");
  const [body, setBody] = useState("");
  const [isUpdate, setIsUpdate] = useState(false);
  const { run, pending } = useProjectAction();
  const preModerated = project.partnered && project.role === "member";
  return (
    <form
      className="flex flex-col gap-3 rounded-lg border border-border bg-surface p-4"
      onSubmit={(e) => {
        e.preventDefault();
        run(() => addCommentAction({ projectId: project.id, taskId, body, isUpdate }), {
          onDone: () => {
            setBody("");
            setIsUpdate(false);
          },
          success: preModerated ? t("sentPending") : t("sent"),
        });
      }}
    >
      <TextAreaField
        label={taskId ? t("labelTask") : t("label")}
        maxLength={LIMITS.comment}
        counter
        rows={3}
        required
        value={body}
        onChange={(e) => setBody(e.target.value)}
      />
      {project.role === "lead" && !taskId ? (
        <Switch
          label={t("asUpdate")}
          description={t("asUpdateHint")}
          checked={isUpdate}
          onCheckedChange={setIsUpdate}
        />
      ) : null}
      {preModerated ? <p className="text-caption text-muted">{t("preModerated")}</p> : null}
      <Button
        type="submit"
        variant="accent"
        className="self-start"
        disabled={!body.trim()}
        loading={pending}
        loadingLabel={tc("loading")}
      >
        {t("send")}
      </Button>
    </form>
  );
}

function CommentItem({ comment }: { comment: ProjectComment }) {
  const t = useTranslations("projects.exchange");
  const tc = useTranslations("common");
  const format = useFormatter();
  const { run, pending } = useProjectAction();
  return (
    <li
      className={
        comment.isUpdate
          ? "flex flex-col gap-2 rounded-lg border border-primary/60 bg-warning-surface p-4"
          : "flex flex-col gap-2 rounded-lg border border-border bg-surface p-4"
      }
    >
      <div className="flex flex-wrap items-center gap-2 text-small">
        {comment.isUpdate ? <Megaphone aria-hidden className="size-4 text-foreground" /> : null}
        <span className="font-semibold text-foreground">
          {comment.isMe ? t("you") : (comment.authorName ?? t("unknown"))}
        </span>
        {comment.authorSchool ? <span className="text-muted">· {comment.authorSchool}</span> : null}
        <span className="text-muted">
          · {format.dateTime(new Date(comment.createdAt), { dateStyle: "medium", timeStyle: "short" })}
        </span>
        {comment.isUpdate ? <Badge tone="next">{t("updateBadge")}</Badge> : null}
        {comment.status === "pending" ? <Badge tone="info">{t("pendingBadge")}</Badge> : null}
        {comment.status === "hidden" ? <Badge tone="danger">{t("hiddenBadge")}</Badge> : null}
      </div>
      <p className="whitespace-pre-line break-words text-body">{comment.body}</p>
      {comment.canModerate || comment.canDelete ? (
        <div className="flex flex-wrap gap-2">
          {comment.canModerate && comment.status === "pending" ? (
            <Button
              variant="secondary"
              size="sm"
              disabled={pending}
              onClick={() => run(() => moderateCommentAction(comment.id, "approve"), { success: t("approved") })}
            >
              <Check aria-hidden />
              {t("approve")}
            </Button>
          ) : null}
          {comment.canModerate && comment.status !== "hidden" ? (
            <Button
              variant="ghost"
              size="sm"
              disabled={pending}
              onClick={() => run(() => moderateCommentAction(comment.id, "hide"), { success: t("hidden") })}
            >
              <EyeOff aria-hidden />
              {t("hide")}
            </Button>
          ) : null}
          {comment.canModerate && comment.status === "hidden" ? (
            <Button
              variant="ghost"
              size="sm"
              disabled={pending}
              onClick={() => run(() => moderateCommentAction(comment.id, "restore"))}
            >
              <RotateCcw aria-hidden />
              {t("restore")}
            </Button>
          ) : null}
          {comment.canDelete ? (
            <ConfirmDialog
              trigger={
                <Button variant="ghost" size="sm" disabled={pending}>
                  <Trash2 aria-hidden />
                  {t("delete")}
                </Button>
              }
              title={t("deleteTitle")}
              description={t("deleteText")}
              confirmLabel={t("delete")}
              cancelLabel={tc("cancel")}
              onConfirm={() => run(() => deleteCommentAction(comment.id))}
            />
          ) : null}
        </div>
      ) : null}
    </li>
  );
}

/** Austausch im Projekt: Kommentare, Updates der Lehrkraft; schulübergreifend vorab moderiert. */
export function ExchangePanel({
  project,
  comments,
  taskId,
}: {
  project: ProjectDetail;
  comments: ProjectComment[];
  taskId: string | null;
}) {
  const t = useTranslations("projects.exchange");
  const writable = project.status !== "archived" && (project.status !== "completed" || project.role === "lead");
  return (
    <div className="flex flex-col gap-4">
      {project.role === "lead" && project.pendingComments ? (
        <p role="status" className="rounded-md bg-surface-selected p-3 text-small text-foreground">
          {t("pendingForYou", { count: project.pendingComments })}
        </p>
      ) : null}
      {writable ? <Composer project={project} taskId={taskId} /> : null}
      {comments.length === 0 ? (
        <p className="rounded-lg border border-dashed border-border-strong p-6 text-center text-small text-muted">
          {t("empty")}
        </p>
      ) : (
        <ul className="flex flex-col gap-2">
          {comments.map((c) => (
            <CommentItem key={c.id} comment={c} />
          ))}
        </ul>
      )}
    </div>
  );
}
