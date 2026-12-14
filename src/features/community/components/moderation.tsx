"use client";

import { useState, useTransition } from "react";
import { useFormatter, useTranslations } from "next-intl";
import { Check, EyeOff, ShieldAlert, Trash2, UserRoundSearch, X } from "lucide-react";
import { Link } from "@/i18n/navigation";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { ConfirmDialog, Dialog, DialogContent } from "@/components/ui/dialog";
import { TextAreaField } from "@/components/ui/field";
import { useToast } from "@/components/ui/toast";
import {
  liftRestrictionAction,
  moderateAction,
  resolveReportAction,
  restrictUserAction,
  revealAuthorAction,
  type CommunityError,
  type RevealedAuthor,
} from "../actions";
import type { QueueItem, ReportItem } from "../queries";
import { LIMITS } from "../schemas";
import { PlainText, useGroupTitle } from "./community-ui";
import { AiFlagBadges } from "@/features/integrations/components/ai-flags";

function useRun() {
  const tErr = useTranslations("community.errors");
  const { toast } = useToast();
  const [pending, startTransition] = useTransition();
  const run = (fn: () => Promise<{ ok: boolean; error?: CommunityError }>, success: string, after?: () => void) =>
    startTransition(async () => {
      const r = await fn();
      if (r.ok) {
        toast({ tone: "success", title: success });
        after?.();
      } else toast({ tone: "error", title: tErr(r.error ?? "generic") });
    });
  return { pending, run };
}

/** Vorab-Freigabe: Beiträge/Kommentare in vorab moderierten Gruppen. */
export function QueueList({ items, aiFlags = {} }: { items: QueueItem[]; aiFlags?: Record<string, string[]> }) {
  const t = useTranslations("moderation.queue");
  const tp = useTranslations("community.post");
  const format = useFormatter();
  const groupTitle = useGroupTitle();
  const { pending, run } = useRun();
  return (
    <ul className="flex flex-col gap-3">
      {items.map((item) => (
        <li key={item.id}>
          <Card className="flex flex-col gap-3" aria-busy={pending || undefined}>
            <div className="flex flex-wrap items-center gap-2 text-small">
              <Badge tone="outline">{t(item.type)}</Badge>
              <span className="font-medium text-foreground">
                {groupTitle({ kind: item.groupKind, title: item.groupTitle })}
              </span>
              <span className="text-muted">
                · {item.anonymous ? tp("anonymous") : (item.authorName ?? tp("unknown"))} ·{" "}
                {format.dateTime(new Date(item.createdAt), { dateStyle: "medium", timeStyle: "short" })}
              </span>
              <AiFlagBadges categories={aiFlags[item.id] ?? []} />
            </div>
            <PlainText text={item.body} />
            <div className="flex flex-wrap gap-2">
              <Button
                variant="accent"
                size="sm"
                onClick={() =>
                  run(() => moderateAction({ type: item.type, id: item.id, action: "approve" }), t("approved"))
                }
              >
                <Check aria-hidden />
                {t("approve")}
              </Button>
              <ConfirmDialog
                trigger={
                  <Button variant="destructive" size="sm">
                    <X aria-hidden />
                    {t("reject")}
                  </Button>
                }
                title={t("rejectTitle")}
                description={t("rejectText")}
                confirmLabel={t("reject")}
                cancelLabel={t("cancel")}
                onConfirm={() =>
                  run(() => moderateAction({ type: item.type, id: item.id, action: "reject" }), t("rejected"))
                }
              />
            </div>
          </Card>
        </li>
      ))}
    </ul>
  );
}

export function ReportList({ reports }: { reports: ReportItem[] }) {
  return (
    <ul className="flex flex-col gap-3">
      {reports.map((r) => (
        <li key={r.id}>
          <ReportCard report={r} />
        </li>
      ))}
    </ul>
  );
}

function ReportCard({ report }: { report: ReportItem }) {
  const t = useTranslations("moderation.reports");
  const tr = useTranslations("community.report.reasons");
  const tp = useTranslations("community.post");
  const tk = useTranslations("community.kinds");
  const format = useFormatter();
  const { pending, run } = useRun();
  const [note, setNote] = useState("");
  const context =
    report.targetType === "message"
      ? report.conversationKind === "class"
        ? t("contextClassChat", { name: report.contextTitle ?? "" })
        : t("contextDirect")
      : report.groupKind && ["students_global", "teachers", "parents"].includes(report.groupKind)
        ? tk(report.groupKind)
        : (report.contextTitle ?? "");
  const hidden = report.targetStatus === "hidden";
  return (
    <Card className="flex flex-col gap-3" aria-busy={pending || undefined}>
      <div className="flex flex-wrap items-center gap-2 text-small">
        <Badge tone="danger">{tr(report.reason as never)}</Badge>
        <Badge tone="outline">{t(`types.${report.targetType}`)}</Badge>
        {report.sameTarget > 1 ? <Badge tone="next">{t("multiple", { count: report.sameTarget })}</Badge> : null}
        {hidden ? <Badge tone="neutral">{t("alreadyHidden")}</Badge> : null}
        <span className="text-muted">
          {context} · {format.dateTime(new Date(report.createdAt), { dateStyle: "medium", timeStyle: "short" })}
        </span>
      </div>
      <div className="rounded-md bg-surface-muted p-3">
        <p className="mb-1 text-caption text-muted">
          {report.anonymous ? tp("anonymous") : (report.authorName ?? tp("unknown"))}
        </p>
        {report.body ? <PlainText text={report.body} /> : <p className="text-small text-body">{t("noContent")}</p>}
      </div>
      {report.note ? (
        <p className="text-small text-body">
          <span className="font-medium text-foreground">{t("note")}:</span> {report.note}
        </p>
      ) : null}
      {report.postId && report.groupId && report.targetType !== "message" ? (
        <Link
          href={`/community/${report.groupId}/posts/${report.postId}`}
          className="self-start text-small font-medium text-foreground underline underline-offset-4"
        >
          {t("openContext")}
        </Link>
      ) : null}
      <TextAreaField
        label={t("resolutionNote")}
        optionalLabel={t("optional")}
        maxLength={LIMITS.reason}
        value={note}
        onChange={(e) => setNote(e.target.value)}
        className="[&_textarea]:min-h-16"
      />
      <div className="flex flex-wrap gap-2">
        {!hidden ? (
          <Button
            variant="accent"
            size="sm"
            onClick={() =>
              run(
                () => resolveReportAction({ reportId: report.id, status: "resolved", action: "hide", note }),
                t("doneHidden"),
              )
            }
          >
            <EyeOff aria-hidden />
            {t("hide")}
          </Button>
        ) : (
          <Button
            variant="accent"
            size="sm"
            onClick={() =>
              run(
                () => resolveReportAction({ reportId: report.id, status: "resolved", action: "none", note }),
                t("done"),
              )
            }
          >
            <Check aria-hidden />
            {t("resolve")}
          </Button>
        )}
        {report.targetType !== "message" ? (
          <ConfirmDialog
            trigger={
              <Button variant="destructive" size="sm">
                <Trash2 aria-hidden />
                {t("remove")}
              </Button>
            }
            title={t("removeTitle")}
            description={t("removeText")}
            confirmLabel={t("remove")}
            cancelLabel={t("cancel")}
            onConfirm={() =>
              run(
                () => resolveReportAction({ reportId: report.id, status: "resolved", action: "remove", note }),
                t("doneRemoved"),
              )
            }
          />
        ) : null}
        <Button
          variant="secondary"
          size="sm"
          onClick={() =>
            run(
              () => resolveReportAction({ reportId: report.id, status: "dismissed", action: "none", note }),
              t("dismissed"),
            )
          }
        >
          {t("dismiss")}
        </Button>
        {report.canReveal ? <RevealDialog reportId={report.id} /> : null}
      </div>
    </Card>
  );
}

/** Urheberschaft aufdecken – nur Moderation, mit Begründung, protokolliert, die Person wird informiert. */
function RevealDialog({ reportId }: { reportId: string }) {
  const t = useTranslations("moderation.reveal");
  const tErr = useTranslations("community.errors");
  const tc = useTranslations("common");
  const [open, setOpen] = useState(false);
  const [reason, setReason] = useState("");
  const [author, setAuthor] = useState<RevealedAuthor | null>(null);
  const [error, setError] = useState<CommunityError | null>(null);
  const [pending, startTransition] = useTransition();
  return (
    <>
      <Button variant="secondary" size="sm" onClick={() => setOpen(true)}>
        <UserRoundSearch aria-hidden />
        {t("open")}
      </Button>
      <Dialog
        open={open}
        onOpenChange={(o) => {
          setOpen(o);
          if (!o) {
            setAuthor(null);
            setReason("");
          }
        }}
      >
        <DialogContent title={t("title")} description={t("intro")} closeLabel={tc("close")}>
          {author ? (
            <div className="flex flex-col gap-2 rounded-md border border-border p-3" role="status">
              <p className="font-semibold text-foreground">{author.name ?? t("unknown")}</p>
              <p className="text-small text-body">
                {t(`kind.${author.accountKind === "student" ? "student" : "adult"}`)}
              </p>
              {author.schools.length ? <p className="text-small text-body">{author.schools.join(", ")}</p> : null}
              <p className="text-caption text-muted">{t("logged")}</p>
              <div className="mt-2 border-t border-border pt-3">
                <RestrictForm students={[{ userId: author.userId, name: author.name, context: null }]} />
              </div>
            </div>
          ) : (
            <form
              className="flex flex-col gap-3"
              onSubmit={(e) => {
                e.preventDefault();
                setError(null);
                startTransition(async () => {
                  const r = await revealAuthorAction({ reportId, reason });
                  if (r.ok && r.data) setAuthor(r.data);
                  else if (!r.ok) setError(r.error);
                });
              }}
            >
              <TextAreaField
                label={t("reason")}
                hint={t("reasonHint")}
                minLength={10}
                maxLength={LIMITS.reason}
                required
                value={reason}
                onChange={(e) => setReason(e.target.value)}
                error={error ? tErr(error) : undefined}
              />
              <Button type="submit" variant="accent" loading={pending} loadingLabel={tc("loading")}>
                <ShieldAlert aria-hidden />
                {t("confirm")}
              </Button>
            </form>
          )}
        </DialogContent>
      </Dialog>
    </>
  );
}

export function RestrictionList({
  restrictions,
}: {
  restrictions: { id: string; name: string | null; until: string; reason: string; canLift: boolean }[];
}) {
  const t = useTranslations("moderation.restrictions");
  const format = useFormatter();
  const { pending, run } = useRun();
  if (restrictions.length === 0) return <p className="text-small text-body">{t("empty")}</p>;
  return (
    <ul className="flex flex-col gap-2" aria-busy={pending || undefined}>
      {restrictions.map((r) => (
        <li key={r.id} className="flex flex-wrap items-center gap-3 rounded-md border border-border p-3">
          <div className="min-w-0 flex-1">
            <p className="font-medium text-foreground">{r.name ?? t("unknown")}</p>
            <p className="text-small text-body">
              {t("until", { date: format.dateTime(new Date(r.until), { dateStyle: "medium", timeStyle: "short" }) })} ·{" "}
              {r.reason}
            </p>
          </div>
          {r.canLift ? (
            <Button variant="secondary" size="sm" onClick={() => run(() => liftRestrictionAction(r.id), t("lifted"))}>
              {t("lift")}
            </Button>
          ) : null}
        </li>
      ))}
    </ul>
  );
}

/** Vorübergehende Einschränkung für eine Schüler:in der eigenen Klasse (Lehrkraft) bzw. beliebig (Moderation). */
export function RestrictForm({
  students,
}: {
  students: { userId: string; name: string | null; context: string | null }[];
}) {
  const t = useTranslations("moderation.restrict");
  const tErr = useTranslations("community.errors");
  const tc = useTranslations("common");
  const { toast } = useToast();
  const [userId, setUserId] = useState(students[0]?.userId ?? "");
  const [days, setDays] = useState("3");
  const [reason, setReason] = useState("");
  const [pending, startTransition] = useTransition();
  if (students.length === 0) return null;
  return (
    <form
      className="flex flex-col gap-3"
      onSubmit={(e) => {
        e.preventDefault();
        startTransition(async () => {
          const r = await restrictUserAction({ userId, days: Number(days), reason });
          if (r.ok) {
            toast({ tone: "success", title: t("done") });
            setReason("");
          } else toast({ tone: "error", title: tErr(r.error) });
        });
      }}
    >
      <label className="flex flex-col gap-1.5 text-small font-medium text-foreground">
        {t("student")}
        <select
          value={userId}
          onChange={(e) => setUserId(e.target.value)}
          className="h-11 rounded-md border border-border-input bg-surface px-3 text-base"
        >
          {students.map((s) => (
            <option key={s.userId} value={s.userId}>
              {s.name ?? t("unknown")}
              {s.context ? ` (${s.context})` : ""}
            </option>
          ))}
        </select>
      </label>
      <label className="flex flex-col gap-1.5 text-small font-medium text-foreground">
        {t("duration")}
        <select
          value={days}
          onChange={(e) => setDays(e.target.value)}
          className="h-11 rounded-md border border-border-input bg-surface px-3 text-base"
        >
          {["1", "3", "7", "14", "30"].map((d) => (
            <option key={d} value={d}>
              {t("days", { count: Number(d) })}
            </option>
          ))}
        </select>
      </label>
      <TextAreaField
        label={t("reason")}
        hint={t("reasonHint")}
        minLength={10}
        maxLength={LIMITS.reason}
        required
        value={reason}
        onChange={(e) => setReason(e.target.value)}
      />
      <Button type="submit" variant="primary" className="self-start" loading={pending} loadingLabel={tc("loading")}>
        {t("submit")}
      </Button>
    </form>
  );
}
