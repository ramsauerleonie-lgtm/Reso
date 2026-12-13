"use client";

import { useState, useTransition } from "react";
import { useTranslations } from "next-intl";
import { Clock, EyeOff, Flag, Send, Trash2, UserX } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { ConfirmDialog } from "@/components/ui/dialog";
import { TextAreaField } from "@/components/ui/field";
import { Switch } from "@/components/ui/switch";
import { useToast } from "@/components/ui/toast";
import {
  blockUserAction,
  createCommentAction,
  deleteCommentAction,
  moderateAction,
  type CommunityError,
} from "../actions";
import type { Comment } from "../queries";
import { LIMITS } from "../schemas";
import { AuthorLine, PlainText } from "./community-ui";
import { ReportDialog } from "./report-dialog";

export function CommentSection({
  postId,
  comments,
  allowAnonymous,
  preModerated,
  studentSpace,
  canModerate,
  canWrite,
}: {
  postId: string;
  comments: Comment[];
  allowAnonymous: boolean;
  preModerated: boolean;
  studentSpace: boolean;
  canModerate: boolean;
  canWrite: boolean;
}) {
  const t = useTranslations("community.comments");
  const tErr = useTranslations("community.errors");
  const tc = useTranslations("common");
  const { toast } = useToast();
  const [body, setBody] = useState("");
  const [anonymous, setAnonymous] = useState(false);
  const [error, setError] = useState<CommunityError | null>(null);
  const [pending, startTransition] = useTransition();

  return (
    <section aria-labelledby="comments-heading" className="flex flex-col gap-4">
      <h2 id="comments-heading" className="text-h2">
        {t("title", { count: comments.filter((c) => c.status === "published").length })}
      </h2>
      {comments.length === 0 ? <p className="text-body">{t("empty")}</p> : null}
      <ul className="flex flex-col gap-3">
        {comments.map((c) => (
          <CommentItem key={c.id} comment={c} studentSpace={studentSpace} canModerate={canModerate} />
        ))}
      </ul>
      {canWrite ? (
        <form
          className="flex flex-col gap-3"
          onSubmit={(e) => {
            e.preventDefault();
            setError(null);
            startTransition(async () => {
              const result = await createCommentAction({ postId, body, anonymous });
              if (!result.ok) {
                setError(result.error);
                return;
              }
              setBody("");
              setAnonymous(false);
              toast(
                result.data?.pending
                  ? { tone: "info", title: t("sentForReview") }
                  : { tone: "success", title: t("published") },
              );
            });
          }}
        >
          <TextAreaField
            label={t("label")}
            maxLength={LIMITS.comment}
            counter
            required
            value={body}
            onChange={(e) => setBody(e.target.value)}
            className="[&_textarea]:min-h-20"
          />
          {allowAnonymous ? <Switch label={t("anonymous")} checked={anonymous} onCheckedChange={setAnonymous} /> : null}
          {preModerated ? <p className="text-small text-body">{t("preModerated")}</p> : null}
          {error ? (
            <p role="alert" className="text-small text-danger">
              {tErr(error)}
            </p>
          ) : null}
          <Button type="submit" variant="accent" loading={pending} loadingLabel={tc("loading")} className="self-end">
            <Send aria-hidden />
            {t("submit")}
          </Button>
        </form>
      ) : null}
    </section>
  );
}

function CommentItem({
  comment,
  studentSpace,
  canModerate,
}: {
  comment: Comment;
  studentSpace: boolean;
  canModerate: boolean;
}) {
  const t = useTranslations("community.comments");
  const tErr = useTranslations("community.errors");
  const tc = useTranslations("common");
  const { toast } = useToast();
  const [reportOpen, setReportOpen] = useState(false);
  const [pending, startTransition] = useTransition();
  const run = (fn: () => Promise<{ ok: boolean; error?: CommunityError }>, success: string) =>
    startTransition(async () => {
      const r = await fn();
      toast(r.ok ? { tone: "success", title: success } : { tone: "error", title: tErr(r.error ?? "generic") });
    });

  return (
    <li className="flex flex-col gap-2 rounded-md border border-border bg-surface p-3" aria-busy={pending || undefined}>
      <div className="flex flex-wrap items-center gap-2">
        <AuthorLine
          name={comment.authorName}
          anonymous={comment.anonymous}
          mine={comment.mine}
          adultInStudentSpace={studentSpace && comment.authorKind === "adult"}
          createdAt={comment.createdAt}
        />
        {comment.status === "pending" ? (
          <Badge tone="next">
            <Clock aria-hidden />
            {t("pending")}
          </Badge>
        ) : null}
      </div>
      <PlainText text={comment.body} />
      <div className="flex flex-wrap gap-1">
        {comment.mine ? (
          <ConfirmDialog
            trigger={
              <Button variant="ghost" size="sm">
                <Trash2 aria-hidden />
                {t("delete")}
              </Button>
            }
            title={t("deleteTitle")}
            description={t("deleteText")}
            confirmLabel={t("delete")}
            cancelLabel={tc("cancel")}
            onConfirm={() => run(() => deleteCommentAction(comment.id), t("deleted"))}
          />
        ) : comment.status === "published" ? (
          <>
            <Button variant="ghost" size="sm" onClick={() => setReportOpen(true)}>
              <Flag aria-hidden />
              {t("report")}
            </Button>
            {comment.authorId ? (
              <ConfirmDialog
                trigger={
                  <Button variant="ghost" size="sm">
                    <UserX aria-hidden />
                    {t("block")}
                  </Button>
                }
                title={t("blockTitle")}
                description={t("blockText")}
                confirmLabel={t("block")}
                cancelLabel={tc("cancel")}
                onConfirm={() => run(() => blockUserAction(comment.authorId!), t("blocked"))}
              />
            ) : null}
            {canModerate ? (
              <ConfirmDialog
                trigger={
                  <Button variant="ghost" size="sm">
                    <EyeOff aria-hidden />
                    {t("modHide")}
                  </Button>
                }
                title={t("modHideTitle")}
                description={t("modHideText")}
                confirmLabel={t("modHide")}
                cancelLabel={tc("cancel")}
                onConfirm={() =>
                  run(() => moderateAction({ type: "comment", id: comment.id, action: "hide" }), t("modHidden"))
                }
              />
            ) : null}
          </>
        ) : null}
      </div>
      <ReportDialog open={reportOpen} onOpenChange={setReportOpen} target={{ type: "comment", id: comment.id }} />
    </li>
  );
}
