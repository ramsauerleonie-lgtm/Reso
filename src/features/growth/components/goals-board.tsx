"use client";

import { useState, useTransition } from "react";
import { useFormatter, useTranslations } from "next-intl";
import { CheckCircle2, Pause, Play, Plus, Target, Trash2, X } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Checkbox } from "@/components/ui/checkbox";
import { ConfirmDialog } from "@/components/ui/dialog";
import { TextAreaField, TextField } from "@/components/ui/field";
import { Progress } from "@/components/ui/progress";
import { useToast } from "@/components/ui/toast";
import {
  addTraitAction,
  createGoalAction,
  deleteGoalAction,
  deleteTraitAction,
  setGoalStatusAction,
  toggleGoalStepAction,
  type GrowthError,
} from "../actions";
import { LIMITS, type TraitKind } from "../schemas";

export type GoalView = {
  id: string;
  title: string;
  note: string | null;
  targetDate: string | null;
  status: "active" | "achieved" | "paused";
  achievedAt: string | null;
  steps: { id: string; label: string; done: boolean }[];
};

/** Neues persönliches Ziel mit optionalen Schritten. */
export function GoalForm() {
  const t = useTranslations("growth.goals");
  const tErr = useTranslations("growth.errors");
  const { toast } = useToast();
  const [title, setTitle] = useState("");
  const [note, setNote] = useState("");
  const [targetDate, setTargetDate] = useState("");
  const [steps, setSteps] = useState<string[]>([""]);
  const [error, setError] = useState<GrowthError | null>(null);
  const [pending, startTransition] = useTransition();
  return (
    <Card>
      <form
        className="flex flex-col gap-4"
        onSubmit={(e) => {
          e.preventDefault();
          setError(null);
          startTransition(async () => {
            const result = await createGoalAction({
              title,
              note,
              targetDate: targetDate || null,
              steps: steps.filter((s) => s.trim()),
            });
            if (!result.ok) {
              setError(result.error);
              return;
            }
            setTitle("");
            setNote("");
            setTargetDate("");
            setSteps([""]);
            toast({ tone: "success", title: t("created") });
          });
        }}
      >
        <h2 className="text-h3">{t("newTitle")}</h2>
        <TextField
          label={t("titleLabel")}
          maxLength={LIMITS.goalTitle}
          required
          value={title}
          onChange={(e) => setTitle(e.target.value)}
        />
        <TextAreaField
          label={t("noteLabel")}
          optionalLabel={t("optional")}
          maxLength={LIMITS.goalNote}
          counter
          value={note}
          onChange={(e) => setNote(e.target.value)}
        />
        <TextField
          label={t("dateLabel")}
          optionalLabel={t("optional")}
          type="date"
          value={targetDate}
          onChange={(e) => setTargetDate(e.target.value)}
        />
        <fieldset className="flex flex-col gap-2">
          <legend className="mb-1 text-small font-medium text-foreground">
            {t("stepsLabel")} <span className="font-normal text-muted">({t("optional")})</span>
          </legend>
          {steps.map((s, i) => (
            <div key={i} className="flex items-end gap-2">
              <TextField
                label={t("stepLabel", { n: i + 1 })}
                maxLength={LIMITS.stepLabel}
                value={s}
                onChange={(e) => setSteps(steps.map((x, j) => (j === i ? e.target.value : x)))}
                className="flex-1"
              />
              {steps.length > 1 ? (
                <Button
                  type="button"
                  variant="ghost"
                  size="icon"
                  aria-label={t("removeStep", { n: i + 1 })}
                  onClick={() => setSteps(steps.filter((_, j) => j !== i))}
                >
                  <X aria-hidden />
                </Button>
              ) : null}
            </div>
          ))}
          {steps.length < 20 ? (
            <Button
              type="button"
              variant="ghost"
              size="sm"
              className="self-start"
              onClick={() => setSteps([...steps, ""])}
            >
              <Plus aria-hidden />
              {t("addStep")}
            </Button>
          ) : null}
        </fieldset>
        {error ? (
          <p role="alert" className="text-small text-danger">
            {tErr(error)}
          </p>
        ) : null}
        <Button type="submit" variant="accent" loading={pending} disabled={!title.trim()} className="self-start">
          {t("create")}
        </Button>
      </form>
    </Card>
  );
}

/** Ein Ziel mit Schritten, Status und Löschen. Erreichte Ziele bringen einmalig Resonanzpunkte. */
export function GoalCard({ goal }: { goal: GoalView }) {
  const t = useTranslations("growth.goals");
  const tErr = useTranslations("growth.errors");
  const tc = useTranslations("common");
  const format = useFormatter();
  const { toast } = useToast();
  const [pending, startTransition] = useTransition();
  const done = goal.steps.filter((s) => s.done).length;
  const run = (fn: () => Promise<{ ok: boolean; error?: GrowthError }>, success?: string) =>
    startTransition(async () => {
      const result = await fn();
      if (!result.ok) toast({ tone: "error", title: tErr(result.error ?? "generic") });
      else if (success) toast({ tone: "success", title: success });
    });

  return (
    <Card className="flex flex-col gap-3" aria-busy={pending || undefined}>
      <div className="flex items-start gap-3">
        <Target aria-hidden className="mt-0.5 size-5 shrink-0 text-foreground" />
        <div className="flex min-w-0 flex-1 flex-col gap-1">
          <h3 className="text-base font-semibold text-foreground">{goal.title}</h3>
          {goal.note ? <p className="text-small whitespace-pre-line text-body">{goal.note}</p> : null}
          <div className="flex flex-wrap gap-2">
            <Badge tone={goal.status === "achieved" ? "success" : goal.status === "paused" ? "neutral" : "info"}>
              {t(`status.${goal.status}`)}
            </Badge>
            {goal.targetDate ? (
              <Badge tone="outline">
                {t("until", {
                  date: format.dateTime(new Date(`${goal.targetDate}T12:00:00Z`), {
                    dateStyle: "medium",
                    timeZone: "UTC",
                  }),
                })}
              </Badge>
            ) : null}
          </div>
        </div>
      </div>
      {goal.steps.length > 0 ? (
        <div className="flex flex-col gap-2">
          <Progress
            value={(done / goal.steps.length) * 100}
            label={t("stepsProgress", { done, total: goal.steps.length })}
            showLabel
          />
          <ul className="flex flex-col gap-1">
            {goal.steps.map((s) => (
              <li key={s.id} className="flex min-h-11 items-center">
                <Checkbox
                  label={<span className={s.done ? "text-body line-through" : undefined}>{s.label}</span>}
                  checked={s.done}
                  disabled={pending}
                  onCheckedChange={(v) => run(() => toggleGoalStepAction({ id: s.id, done: v === true }))}
                />
              </li>
            ))}
          </ul>
        </div>
      ) : null}
      <div className="flex flex-wrap gap-2">
        {goal.status !== "achieved" ? (
          <Button
            variant="accent"
            size="sm"
            disabled={pending}
            onClick={() => run(() => setGoalStatusAction({ id: goal.id, status: "achieved" }), t("achievedToast"))}
          >
            <CheckCircle2 aria-hidden />
            {t("markAchieved")}
          </Button>
        ) : (
          <Button
            variant="secondary"
            size="sm"
            disabled={pending}
            onClick={() => run(() => setGoalStatusAction({ id: goal.id, status: "active" }))}
          >
            {t("reopen")}
          </Button>
        )}
        {goal.status === "active" ? (
          <Button
            variant="ghost"
            size="sm"
            disabled={pending}
            onClick={() => run(() => setGoalStatusAction({ id: goal.id, status: "paused" }))}
          >
            <Pause aria-hidden />
            {t("pause")}
          </Button>
        ) : goal.status === "paused" ? (
          <Button
            variant="ghost"
            size="sm"
            disabled={pending}
            onClick={() => run(() => setGoalStatusAction({ id: goal.id, status: "active" }))}
          >
            <Play aria-hidden />
            {t("resume")}
          </Button>
        ) : null}
        <ConfirmDialog
          trigger={
            <Button variant="ghost" size="sm" aria-label={t("deleteNamed", { title: goal.title })}>
              <Trash2 aria-hidden />
              {t("delete")}
            </Button>
          }
          title={t("deleteTitle")}
          description={t("deleteText")}
          confirmLabel={t("delete")}
          cancelLabel={tc("cancel")}
          onConfirm={async () => {
            const result = await deleteGoalAction(goal.id);
            toast(result.ok ? { tone: "success", title: t("deleted") } : { tone: "error", title: tErr(result.error) });
          }}
        />
      </div>
    </Card>
  );
}

/** Stärken oder Interessen: freie Einträge der Person (keine vorgegebenen Listen). */
export function TraitEditor({ kind, items }: { kind: TraitKind; items: { id: string; label: string }[] }) {
  const t = useTranslations("growth.traits");
  const tErr = useTranslations("growth.errors");
  const { toast } = useToast();
  const [label, setLabel] = useState("");
  const [pending, startTransition] = useTransition();
  return (
    <Card className="flex flex-col gap-4">
      <div>
        <h2 className="text-h3">{t(`${kind}.title`)}</h2>
        <p className="text-small text-body">{t(`${kind}.text`)}</p>
      </div>
      {items.length > 0 ? (
        <ul className="flex flex-wrap gap-2">
          {items.map((item) => (
            <li
              key={item.id}
              className="inline-flex items-center gap-1 rounded-full border border-border bg-surface-selected py-1 pr-1 pl-3 text-small text-foreground"
            >
              {item.label}
              <button
                type="button"
                aria-label={t("remove", { label: item.label })}
                disabled={pending}
                className="grid size-8 place-items-center rounded-full hover:bg-surface-muted focus-visible:outline-2 focus-visible:outline-ring"
                onClick={() =>
                  startTransition(async () => {
                    const result = await deleteTraitAction(item.id);
                    if (!result.ok) toast({ tone: "error", title: tErr(result.error) });
                  })
                }
              >
                <X aria-hidden className="size-4" />
              </button>
            </li>
          ))}
        </ul>
      ) : (
        <p className="text-small text-muted">{t(`${kind}.empty`)}</p>
      )}
      <form
        className="flex items-end gap-2"
        onSubmit={(e) => {
          e.preventDefault();
          if (!label.trim()) return;
          startTransition(async () => {
            const result = await addTraitAction({ kind, label });
            if (!result.ok) {
              toast({ tone: "error", title: tErr(result.error) });
              return;
            }
            setLabel("");
          });
        }}
      >
        <TextField
          label={t(`${kind}.add`)}
          maxLength={LIMITS.traitLabel}
          value={label}
          onChange={(e) => setLabel(e.target.value)}
          className="flex-1"
        />
        <Button type="submit" variant="secondary" loading={pending} disabled={!label.trim()}>
          {t("addButton")}
        </Button>
      </form>
    </Card>
  );
}
