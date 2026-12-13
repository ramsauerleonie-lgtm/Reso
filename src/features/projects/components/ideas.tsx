"use client";

import { useState } from "react";
import { useFormatter, useTranslations } from "next-intl";
import { Check, Lightbulb, X } from "lucide-react";
import { Link, useRouter } from "@/i18n/navigation";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { ConfirmDialog, Dialog, DialogContent, DialogTrigger } from "@/components/ui/dialog";
import { TextAreaField, TextField } from "@/components/ui/field";
import { decideIdeaAction, decidePartnershipAction, submitIdeaAction, withdrawIdeaAction } from "../actions";
import type { ClassIdea, Idea, PendingPartnership } from "../queries";
import { LIMITS } from "../schemas";
import { SelectField, useProjectAction } from "./client-kit";

function IdeaStatus({ status }: { status: Idea["status"] }) {
  const t = useTranslations("projects.ideas.state");
  return (
    <Badge tone={status === "accepted" ? "success" : status === "declined" ? "neutral" : "next"}>{t(status)}</Badge>
  );
}

/** Projektidee vorschlagen (Schüler:innen, nur für die eigene Klasse). */
export function IdeaForm({ classes }: { classes: { id: string; name: string }[] }) {
  const t = useTranslations("projects.ideas");
  const tc = useTranslations("common");
  const [classId, setClassId] = useState(classes[0]?.id ?? "");
  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const { run, pending } = useProjectAction();
  if (!classes.length) return <p className="text-small text-muted">{t("noClass")}</p>;
  return (
    <form
      className="flex flex-col gap-4 rounded-lg border border-border bg-surface p-4"
      onSubmit={(e) => {
        e.preventDefault();
        run(() => submitIdeaAction({ classId, title, description }), {
          success: t("submitted"),
          onDone: () => {
            setTitle("");
            setDescription("");
          },
        });
      }}
    >
      {classes.length > 1 ? (
        <SelectField
          label={t("class")}
          value={classId}
          onChange={setClassId}
          options={classes.map((c) => ({ value: c.id, label: c.name }))}
        />
      ) : null}
      <TextField
        label={t("title")}
        required
        minLength={3}
        maxLength={LIMITS.title}
        value={title}
        onChange={(e) => setTitle(e.target.value)}
      />
      <TextAreaField
        label={t("description")}
        hint={t("descriptionHint")}
        optionalLabel={tc("optional")}
        maxLength={LIMITS.ideaDescription}
        counter
        rows={4}
        value={description}
        onChange={(e) => setDescription(e.target.value)}
      />
      <p className="text-caption text-muted">{t("privacyNote")}</p>
      <Button type="submit" variant="accent" className="self-start" loading={pending} loadingLabel={tc("loading")}>
        <Lightbulb aria-hidden />
        {t("submit")}
      </Button>
    </form>
  );
}

export function MyIdeas({ ideas }: { ideas: Idea[] }) {
  const t = useTranslations("projects.ideas");
  const tc = useTranslations("common");
  const format = useFormatter();
  const { run } = useProjectAction();
  if (!ideas.length) return <p className="text-small text-muted">{t("mineEmpty")}</p>;
  return (
    <ul className="flex flex-col gap-2">
      {ideas.map((i) => (
        <li key={i.id} className="flex flex-col gap-2 rounded-lg border border-border bg-surface p-4">
          <div className="flex flex-wrap items-center gap-2">
            <span className="flex-1 font-medium text-foreground">{i.title}</span>
            <IdeaStatus status={i.status} />
          </div>
          <p className="text-caption text-muted">
            {i.className} · {format.dateTime(new Date(i.createdAt), { dateStyle: "medium" })}
          </p>
          {i.description ? (
            <p className="whitespace-pre-line break-words text-small text-body">{i.description}</p>
          ) : null}
          {i.note ? (
            <p className="rounded-md bg-surface-muted p-3 text-small text-body">{t("teacherNote", { note: i.note })}</p>
          ) : null}
          <div className="flex flex-wrap gap-2">
            {i.projectId ? (
              <Button variant="secondary" size="sm" asChild>
                <Link href={`/projects/${i.projectId}`}>{t("toProject")}</Link>
              </Button>
            ) : null}
            {i.status === "open" ? (
              <ConfirmDialog
                trigger={
                  <Button variant="ghost" size="sm">
                    {t("withdraw")}
                  </Button>
                }
                title={t("withdrawTitle")}
                description={t("withdrawText")}
                confirmLabel={t("withdraw")}
                cancelLabel={tc("cancel")}
                onConfirm={() => run(() => withdrawIdeaAction(i.id), { success: t("withdrawn") })}
              />
            ) : null}
          </div>
        </li>
      ))}
    </ul>
  );
}

function DecideDialog({ idea, accept }: { idea: ClassIdea; accept: boolean }) {
  const t = useTranslations("projects.ideas");
  const tc = useTranslations("common");
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [note, setNote] = useState("");
  const { run, pending } = useProjectAction();
  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        <Button variant={accept ? "primary" : "secondary"} size="sm">
          {accept ? <Check aria-hidden /> : <X aria-hidden />}
          {accept ? t("accept") : t("decline")}
        </Button>
      </DialogTrigger>
      <DialogContent
        title={accept ? t("acceptTitle") : t("declineTitle")}
        description={accept ? t("acceptText") : t("declineText")}
        closeLabel={tc("close")}
      >
        <form
          className="flex flex-col gap-4"
          onSubmit={(e) => {
            e.preventDefault();
            run(() => decideIdeaAction({ ideaId: idea.id, accept, note }), {
              success: accept ? t("accepted") : t("declined"),
              onDone: (d) => {
                setOpen(false);
                if (d?.projectId) router.push(`/projects/${d.projectId}/settings`);
              },
            });
          }}
        >
          <TextAreaField
            label={t("note")}
            hint={t("noteHint")}
            optionalLabel={tc("optional")}
            maxLength={LIMITS.note}
            rows={3}
            value={note}
            onChange={(e) => setNote(e.target.value)}
          />
          <Button
            type="submit"
            variant={accept ? "primary" : "secondary"}
            block
            loading={pending}
            loadingLabel={tc("loading")}
          >
            {accept ? t("acceptConfirm") : t("declineConfirm")}
          </Button>
        </form>
      </DialogContent>
    </Dialog>
  );
}

/** Ideen der Klassen, die die Lehrkraft unterrichtet. */
export function ClassIdeas({ ideas }: { ideas: ClassIdea[] }) {
  const t = useTranslations("projects.ideas");
  const format = useFormatter();
  if (!ideas.length) return <p className="text-small text-muted">{t("classEmpty")}</p>;
  return (
    <ul className="flex flex-col gap-2">
      {ideas.map((i) => (
        <li key={i.id} className="flex flex-col gap-2 rounded-lg border border-border bg-surface p-4">
          <div className="flex flex-wrap items-center gap-2">
            <span className="flex-1 font-medium text-foreground">{i.title}</span>
            <IdeaStatus status={i.status} />
          </div>
          <p className="text-caption text-muted">
            {t("from", { name: i.authorName ?? t("unknown"), className: i.className })} ·{" "}
            {format.dateTime(new Date(i.createdAt), { dateStyle: "medium" })}
          </p>
          {i.description ? (
            <p className="whitespace-pre-line break-words text-small text-body">{i.description}</p>
          ) : null}
          {i.status === "open" ? (
            <div className="flex flex-wrap gap-2">
              <DecideDialog idea={i} accept />
              <DecideDialog idea={i} accept={false} />
            </div>
          ) : i.projectId ? (
            <Button variant="secondary" size="sm" className="self-start" asChild>
              <Link href={`/projects/${i.projectId}`}>{t("toProject")}</Link>
            </Button>
          ) : null}
        </li>
      ))}
    </ul>
  );
}

/** Freigabe schulübergreifender Projekte durch die Schuladministration (je Schule einzeln). */
export function PartnershipCard({
  item,
  leads,
}: {
  item: PendingPartnership;
  leads: { userId: string; name: string | null }[];
}) {
  const t = useTranslations("projects.partnerAdmin");
  const tc = useTranslations("common");
  const [leadId, setLeadId] = useState(leads[0]?.userId ?? "");
  const { run, pending } = useProjectAction();
  const isPartner = item.side === "partner";
  return (
    <li className="flex flex-col gap-3 rounded-lg border border-border bg-surface p-4 shadow-card">
      <div className="flex flex-wrap items-center gap-2">
        <span className="flex-1 font-semibold text-foreground">{item.projectTitle}</span>
        <Badge tone="next">{isPartner ? t("sidePartner") : t("sideOwner")}</Badge>
      </div>
      <p className="text-small text-body">{t("schools", { owner: item.ownerSchool, partner: item.partnerSchool })}</p>
      {item.projectDescription ? (
        <p className="whitespace-pre-line break-words text-small text-body">{item.projectDescription}</p>
      ) : null}
      {item.projectGoals ? (
        <p className="whitespace-pre-line break-words text-small text-body">
          <span className="font-medium text-foreground">{t("goals")} </span>
          {item.projectGoals}
        </p>
      ) : null}
      <ul className="list-disc pl-5 text-caption text-muted">
        <li>{t("ruleNames")}</li>
        <li>{t("ruleModeration")}</li>
        <li>{t("ruleNoMessages")}</li>
      </ul>
      {isPartner ? (
        leads.length ? (
          <SelectField
            label={t("lead")}
            hint={t("leadHint")}
            value={leadId}
            onChange={setLeadId}
            options={leads.map((l) => ({ value: l.userId, label: l.name ?? t("unknown") }))}
          />
        ) : (
          <p className="text-small text-danger">{t("noLeads")}</p>
        )
      ) : null}
      <div className="flex flex-wrap gap-2">
        <Button
          variant="primary"
          disabled={pending || (isPartner && !leadId)}
          onClick={() =>
            run(
              () =>
                decidePartnershipAction({
                  partnershipId: item.id,
                  side: item.side,
                  approve: true,
                  leadId: isPartner ? leadId : null,
                }),
              { success: t("approved") },
            )
          }
        >
          {t("approve")}
        </Button>
        <ConfirmDialog
          trigger={
            <Button variant="destructive" disabled={pending}>
              {t("decline")}
            </Button>
          }
          title={t("declineTitle")}
          description={t("declineText")}
          confirmLabel={t("decline")}
          cancelLabel={tc("cancel")}
          onConfirm={() =>
            run(
              () => decidePartnershipAction({ partnershipId: item.id, side: item.side, approve: false, leadId: null }),
              { success: t("declined") },
            )
          }
        />
      </div>
    </li>
  );
}
