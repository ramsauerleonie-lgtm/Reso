"use client";

import { useState, useTransition } from "react";
import { ArrowDown, ArrowUp, Plus, Save, Trash2, X } from "lucide-react";
import { useTranslations } from "next-intl";
import { useRouter } from "@/i18n/navigation";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { TextAreaField, TextField } from "@/components/ui/field";
import { SelectField } from "@/components/ui/select-field";
import { Switch } from "@/components/ui/switch";
import { useToast } from "@/components/ui/toast";
import { fromLocalInput, toLocalInput } from "@/features/events/components/event-form";
import {
  initialScope,
  ScopePicker,
  type ScopeOptions,
  type ScopeValue,
} from "@/features/events/components/scope-picker";
import { saveSurveyAction } from "../actions";
import {
  MAX_QUESTIONS,
  QUESTION_KINDS,
  RECURRENCES,
  surveySchema,
  type QuestionInput,
  type QuestionKind,
  type Recurrence,
} from "../schemas";

type DraftQuestion = QuestionInput & { key: string };

/** Fragen ohne den internen Listen-Schlüssel. */
function stripKey(q: DraftQuestion): QuestionInput {
  const { key, ...rest } = q;
  void key;
  return rest;
}

let counter = 0;
const nextKey = () => `q${++counter}`;

/** Nächste freie Options-ID (o1, o2 …). */
export function nextOptionKey(options: { id: string }[]) {
  let n = options.length + 1;
  while (options.some((o) => o.id === `o${n}`)) n++;
  return `o${n}`;
}

export function emptyQuestion(kind: QuestionKind): QuestionInput {
  return {
    kind,
    prompt: "",
    options:
      kind === "single_choice" || kind === "multiple_choice"
        ? [
            { id: "o1", label: "" },
            { id: "o2", label: "" },
          ]
        : [],
    scale_min: kind === "scale" ? 1 : null,
    scale_max: kind === "scale" ? 5 : null,
    min_label: "",
    max_label: "",
    required: kind !== "free_text",
  };
}

export type SurveyFormValue = {
  id: string;
  scope: ScopeValue;
  anonymous: boolean;
  title: string;
  description: string;
  opensAt: string | null;
  closesAt: string | null;
  recurrence: Recurrence;
  questions: QuestionInput[];
  hasAnswers: boolean;
};

export function SurveyBuilder({ initial, options }: { initial: SurveyFormValue | null; options: ScopeOptions }) {
  const t = useTranslations("surveys.builder");
  const tk = useTranslations("surveys.kinds");
  const tr = useTranslations("surveys.recurrences");
  const tErr = useTranslations("surveys.errors");
  const router = useRouter();
  const { toast } = useToast();
  const [pending, startTransition] = useTransition();
  const locked = initial?.hasAnswers ?? false;
  const [scope, setScope] = useState<ScopeValue>(initial?.scope ?? initialScope(options, ["student"]));
  const [anonymous, setAnonymous] = useState(initial?.anonymous ?? true);
  const [title, setTitle] = useState(initial?.title ?? "");
  const [description, setDescription] = useState(initial?.description ?? "");
  const [opens, setOpens] = useState(toLocalInput(initial?.opensAt ?? null));
  const [closes, setCloses] = useState(toLocalInput(initial?.closesAt ?? null));
  const [recurrence, setRecurrence] = useState<Recurrence>(initial?.recurrence ?? "none");
  const [questions, setQuestions] = useState<DraftQuestion[]>(
    (initial?.questions ?? [emptyQuestion("single_choice")]).map((q) => ({ ...q, key: nextKey() })),
  );
  const [error, setError] = useState<string | null>(null);

  const hasStudents = scope.audience.includes("student");

  function update(key: string, patch: Partial<QuestionInput>) {
    setQuestions((qs) => qs.map((q) => (q.key === key ? { ...q, ...patch } : q)));
  }
  function move(index: number, dir: -1 | 1) {
    setQuestions((qs) => {
      const next = [...qs];
      const [item] = next.splice(index, 1);
      next.splice(index + dir, 0, item!);
      return next;
    });
  }

  function submit() {
    const input = {
      id: initial?.id ?? null,
      scope: scope.scope,
      schoolId: scope.scope === "school" ? scope.schoolId : null,
      classId: scope.scope === "class" ? scope.classId : null,
      audience: scope.audience,
      anonymous: hasStudents ? true : anonymous,
      title,
      description,
      opensAt: fromLocalInput(opens),
      closesAt: fromLocalInput(closes),
      recurrence,
      questions: locked ? null : questions.map(stripKey),
    };
    const v = surveySchema.safeParse(input);
    if (!v.success) {
      const path = v.error.issues[0]?.path ?? [];
      setError(
        path[0] === "audience"
          ? t("audienceRequired")
          : path[0] === "closesAt"
            ? t("timeInvalid")
            : path[0] === "questions"
              ? t("questionInvalid", { number: Number(path[1] ?? 0) + 1 })
              : t("required"),
      );
      return;
    }
    setError(null);
    startTransition(async () => {
      const r = await saveSurveyAction(input);
      if (!r.ok) return toast({ title: tErr(r.error), tone: "error" });
      toast({ title: t("saved"), tone: "success" });
      router.push(`/surveys/${r.data ?? initial?.id}/results`);
    });
  }

  return (
    <form
      noValidate
      className="flex flex-col gap-6"
      onSubmit={(e) => {
        e.preventDefault();
        submit();
      }}
    >
      <Card className="flex flex-col gap-4">
        <TextField label={t("title")} value={title} maxLength={160} onChange={(e) => setTitle(e.target.value)} />
        <TextAreaField
          label={t("description")}
          optionalLabel={t("optional")}
          value={description}
          maxLength={2000}
          counter
          onChange={(e) => setDescription(e.target.value)}
        />
        <div className="grid gap-4 sm:grid-cols-2">
          <TextField
            label={t("opens")}
            optionalLabel={t("optional")}
            type="datetime-local"
            value={opens}
            onChange={(e) => setOpens(e.target.value)}
          />
          <TextField
            label={t("closes")}
            optionalLabel={t("optional")}
            type="datetime-local"
            value={closes}
            onChange={(e) => setCloses(e.target.value)}
          />
        </div>
        <SelectField
          label={t("recurrence")}
          hint={locked ? t("lockedHint") : t("recurrenceHint")}
          value={recurrence}
          onChange={(v) => !locked && setRecurrence(v as Recurrence)}
          options={RECURRENCES.filter((r) => !locked || r === recurrence).map((r) => ({ value: r, label: tr(r) }))}
        />
      </Card>

      <Card className="flex flex-col gap-4">
        <ScopePicker
          value={scope}
          onChange={(v) => !locked && setScope(v)}
          options={options}
          locked={!!initial}
          studentLocked={!anonymous && !hasStudents}
        />
        <Switch
          label={t("anonymous")}
          description={hasStudents ? t("anonymousStudents") : anonymous ? t("anonymousHint") : t("namedHint")}
          checked={hasStudents || anonymous}
          disabled={hasStudents || locked}
          onCheckedChange={setAnonymous}
        />
      </Card>

      <section aria-labelledby="questions" className="flex flex-col gap-4">
        <h2 id="questions" className="text-h3">
          {t("questions")}
        </h2>
        {locked ? <p className="text-small text-body">{t("questionsLocked")}</p> : null}
        {questions.map((q, i) => (
          <Card key={q.key} className="flex flex-col gap-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <p className="font-semibold text-foreground">{t("questionNumber", { number: i + 1 })}</p>
              {!locked ? (
                <div className="flex gap-1">
                  <Button
                    type="button"
                    variant="ghost"
                    size="icon"
                    aria-label={t("moveUp")}
                    disabled={i === 0}
                    onClick={() => move(i, -1)}
                  >
                    <ArrowUp aria-hidden />
                  </Button>
                  <Button
                    type="button"
                    variant="ghost"
                    size="icon"
                    aria-label={t("moveDown")}
                    disabled={i === questions.length - 1}
                    onClick={() => move(i, 1)}
                  >
                    <ArrowDown aria-hidden />
                  </Button>
                  <Button
                    type="button"
                    variant="ghost"
                    size="icon"
                    aria-label={t("removeQuestion")}
                    disabled={questions.length === 1}
                    onClick={() => setQuestions((qs) => qs.filter((x) => x.key !== q.key))}
                  >
                    <Trash2 aria-hidden />
                  </Button>
                </div>
              ) : null}
            </div>
            <fieldset disabled={locked} className="flex flex-col gap-4">
              <SelectField
                label={t("kind")}
                value={q.kind}
                onChange={(v) => update(q.key, { ...emptyQuestion(v as QuestionKind), prompt: q.prompt })}
                options={QUESTION_KINDS.map((k) => ({ value: k, label: tk(k) }))}
              />
              <TextField
                label={t("prompt")}
                value={q.prompt}
                maxLength={500}
                onChange={(e) => update(q.key, { prompt: e.target.value })}
              />
              {q.kind === "single_choice" || q.kind === "multiple_choice" ? (
                <div className="flex flex-col gap-2">
                  <p className="text-small font-medium text-foreground">{t("options")}</p>
                  {q.options.map((o, oi) => (
                    <div key={o.id} className="flex items-end gap-2">
                      <TextField
                        label={t("optionLabel", { number: oi + 1 })}
                        className="flex-1"
                        value={o.label}
                        maxLength={200}
                        onChange={(e) =>
                          update(q.key, {
                            options: q.options.map((x) => (x.id === o.id ? { ...x, label: e.target.value } : x)),
                          })
                        }
                      />
                      <Button
                        type="button"
                        variant="ghost"
                        size="icon"
                        aria-label={t("removeOption", { number: oi + 1 })}
                        disabled={q.options.length <= 2}
                        onClick={() => update(q.key, { options: q.options.filter((x) => x.id !== o.id) })}
                      >
                        <X aria-hidden />
                      </Button>
                    </div>
                  ))}
                  {q.options.length < 12 ? (
                    <Button
                      type="button"
                      variant="secondary"
                      size="sm"
                      className="self-start"
                      onClick={() =>
                        update(q.key, { options: [...q.options, { id: nextOptionKey(q.options), label: "" }] })
                      }
                    >
                      <Plus aria-hidden />
                      {t("addOption")}
                    </Button>
                  ) : null}
                </div>
              ) : null}
              {q.kind === "scale" ? (
                <div className="grid gap-4 sm:grid-cols-2">
                  <SelectField
                    label={t("scaleMin")}
                    value={String(q.scale_min ?? 1)}
                    onChange={(v) => update(q.key, { scale_min: Number(v) })}
                    options={[0, 1].map((n) => ({ value: String(n), label: String(n) }))}
                  />
                  <SelectField
                    label={t("scaleMax")}
                    value={String(q.scale_max ?? 5)}
                    onChange={(v) => update(q.key, { scale_max: Number(v) })}
                    options={[3, 4, 5, 6, 7, 10].map((n) => ({ value: String(n), label: String(n) }))}
                  />
                  <TextField
                    label={t("minLabel")}
                    optionalLabel={t("optional")}
                    value={q.min_label ?? ""}
                    maxLength={60}
                    onChange={(e) => update(q.key, { min_label: e.target.value })}
                  />
                  <TextField
                    label={t("maxLabel")}
                    optionalLabel={t("optional")}
                    value={q.max_label ?? ""}
                    maxLength={60}
                    onChange={(e) => update(q.key, { max_label: e.target.value })}
                  />
                </div>
              ) : null}
              {q.kind === "free_text" ? <p className="text-caption text-muted">{t("freeTextHint")}</p> : null}
              <Switch
                label={t("requiredLabel")}
                checked={q.required}
                onCheckedChange={(c) => update(q.key, { required: c })}
              />
            </fieldset>
          </Card>
        ))}
        {!locked && questions.length < MAX_QUESTIONS ? (
          <Button
            type="button"
            variant="secondary"
            className="self-start"
            onClick={() => setQuestions((qs) => [...qs, { ...emptyQuestion("single_choice"), key: nextKey() }])}
          >
            <Plus aria-hidden />
            {t("addQuestion")}
          </Button>
        ) : null}
      </section>

      {error ? (
        <p role="alert" className="text-small text-danger">
          {error}
        </p>
      ) : null}
      <Button type="submit" variant="primary" loading={pending} className="self-start">
        <Save aria-hidden />
        {t("save")}
      </Button>
    </form>
  );
}
