"use client";

import { useState, useTransition } from "react";
import { CheckCircle2, Send } from "lucide-react";
import { useTranslations } from "next-intl";
import { useRouter } from "@/i18n/navigation";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Checkbox } from "@/components/ui/checkbox";
import { TextAreaField } from "@/components/ui/field";
import { RadioCardGroup } from "@/components/ui/radio-card";
import { ScaleRating } from "@/components/ui/scale-rating";
import { useToast } from "@/components/ui/toast";
import { submitSurveyAction } from "../actions";
import { missingRequired, type Answers, type SurveyQuestion } from "../schemas";

/**
 * Fragebogen ausfüllen. Anonyme Umfragen: Antworten werden ohne Person und ohne Datum gespeichert;
 * die Teilnahme wird nur vermerkt, damit niemand zweimal antwortet.
 */
export function SurveyResponse({
  surveyId,
  questions,
  anonymous,
  preview,
}: {
  surveyId: string;
  questions: SurveyQuestion[];
  anonymous: boolean;
  preview?: boolean;
}) {
  const t = useTranslations("surveys.respond");
  const tErr = useTranslations("surveys.errors");
  const router = useRouter();
  const { toast } = useToast();
  const [pending, startTransition] = useTransition();
  const [answers, setAnswers] = useState<Answers>({});
  const [missing, setMissing] = useState<string[]>([]);
  const [done, setDone] = useState(false);

  if (done) {
    return (
      <Card className="flex flex-col items-start gap-3">
        <CheckCircle2 aria-hidden className="size-8 text-success" />
        <p className="text-h3">{t("thanks")}</p>
        <p className="text-body">{anonymous ? t("thanksAnonymous") : t("thanksNamed")}</p>
        <Button variant="secondary" onClick={() => router.push("/surveys")}>
          {t("backToList")}
        </Button>
      </Card>
    );
  }

  return (
    <form
      noValidate
      className="flex flex-col gap-4"
      onSubmit={(e) => {
        e.preventDefault();
        if (preview) return;
        const m = missingRequired(questions, answers);
        setMissing(m);
        if (m.length) return;
        startTransition(async () => {
          const r = await submitSurveyAction(surveyId, answers);
          if (!r.ok) return toast({ title: tErr(r.error), tone: "error" });
          setDone(true);
        });
      }}
    >
      <p className="text-small text-body">{anonymous ? t("anonymousNote") : t("namedNote")}</p>
      {questions.map((q, i) => {
        const a = answers[q.id];
        const label = `${i + 1}. ${q.prompt}`;
        const invalid = missing.includes(q.id);
        return (
          <Card key={q.id} className="flex flex-col gap-3" aria-invalid={invalid || undefined}>
            <p className="font-semibold text-foreground" id={`q-${q.id}`}>
              {label}
              {!q.required ? <span className="ml-1 font-normal text-muted">({t("optional")})</span> : null}
            </p>
            {q.kind === "single_choice" ? (
              <RadioCardGroup
                label={label}
                value={a && "choices" in a ? (a.choices[0] ?? "") : ""}
                onValueChange={(v) => setAnswers({ ...answers, [q.id]: { choices: [v] } })}
                options={q.options.map((o) => ({ value: o.id, title: o.label }))}
              />
            ) : null}
            {q.kind === "multiple_choice" ? (
              <div role="group" aria-labelledby={`q-${q.id}`} className="flex flex-col gap-3">
                {q.options.map((o) => {
                  const chosen = a && "choices" in a ? a.choices : [];
                  return (
                    <Checkbox
                      key={o.id}
                      label={o.label}
                      checked={chosen.includes(o.id)}
                      onCheckedChange={(c) =>
                        setAnswers({
                          ...answers,
                          [q.id]: { choices: c ? [...chosen, o.id] : chosen.filter((x) => x !== o.id) },
                        })
                      }
                    />
                  );
                })}
              </div>
            ) : null}
            {q.kind === "scale" ? (
              <>
                <ScaleRating
                  label={label}
                  min={q.scale_min ?? 1}
                  max={q.scale_max ?? 5}
                  lowLabel={q.min_label ?? undefined}
                  highLabel={q.max_label ?? undefined}
                  value={a && "scale" in a ? a.scale : undefined}
                  onChange={(v) => setAnswers({ ...answers, [q.id]: { scale: v } })}
                />
                {q.min_label || q.max_label ? (
                  <p className="flex justify-between text-caption text-muted">
                    <span>{q.min_label}</span>
                    <span>{q.max_label}</span>
                  </p>
                ) : null}
              </>
            ) : null}
            {q.kind === "free_text" ? (
              <TextAreaField
                label={t("yourAnswer")}
                hint={anonymous ? t("freeTextHint") : undefined}
                maxLength={2000}
                counter
                value={a && "text" in a ? a.text : ""}
                onChange={(e) => setAnswers({ ...answers, [q.id]: { text: e.target.value } })}
              />
            ) : null}
            {invalid ? (
              <p role="alert" className="text-small text-danger">
                {t("requiredAnswer")}
              </p>
            ) : null}
          </Card>
        );
      })}
      {preview ? (
        <p className="text-small text-muted">{t("previewNote")}</p>
      ) : (
        <Button type="submit" variant="accent" loading={pending} className="self-start">
          <Send aria-hidden />
          {t("submit")}
        </Button>
      )}
    </form>
  );
}
