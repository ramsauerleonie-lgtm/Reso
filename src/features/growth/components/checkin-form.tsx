"use client";

import { useState, useTransition } from "react";
import { useTranslations } from "next-intl";
import { CheckCircle2, Heart, Lock, Share2 } from "lucide-react";
import { Link, useRouter } from "@/i18n/navigation";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { TextAreaField } from "@/components/ui/field";
import { StepProgress } from "@/components/ui/progress";
import { RadioCardGroup } from "@/components/ui/radio-card";
import { ScaleRating } from "@/components/ui/scale-rating";
import { ChipGroup } from "@/components/ui/segmented";
import { useToast } from "@/components/ui/toast";
import { saveCheckinAction, updateCheckinAction, type GrowthError } from "../actions";
import { DIMENSIONS, LIMITS, TOPICS, type Dimension, type Topic } from "../schemas";
import { DIMENSION_ICONS } from "./dimension-ui";
import { SupportNote } from "./support-note";

export type CheckinDraft = {
  values: Partial<Record<Dimension, number | null>>;
  note: string;
  reflection: string;
  topics: Topic[];
};

export type ShareOption = { teacherId: string; teacherName: string; className: string };

const EMPTY: CheckinDraft = { values: {}, note: "", reflection: "", topics: [] };

function ValuesFields({
  draft,
  setDraft,
  textEnabled,
}: {
  draft: CheckinDraft;
  setDraft: (d: CheckinDraft) => void;
  textEnabled: boolean;
}) {
  const t = useTranslations("growth.checkin");
  return (
    <div className="flex flex-col gap-3">
      {DIMENSIONS.map((d) => {
        const Icon = DIMENSION_ICONS[d];
        return (
          <ScaleRating
            key={d}
            label={t(`dimensions.${d}`)}
            icon={<Icon aria-hidden />}
            value={draft.values[d] ?? undefined}
            onChange={(v) => setDraft({ ...draft, values: { ...draft.values, [d]: v } })}
            lowLabel={t("low")}
            highLabel={t("high")}
          />
        );
      })}
      <TextAreaField
        label={t("noteLabel")}
        optionalLabel={t("optional")}
        placeholder={t("notePlaceholder")}
        maxLength={LIMITS.note}
        counter
        value={draft.note}
        disabled={!textEnabled}
        hint={textEnabled ? undefined : t("textUnavailable")}
        onChange={(e) => setDraft({ ...draft, note: e.target.value })}
        className="mt-2"
      />
    </div>
  );
}

function MomentFields({
  draft,
  setDraft,
  textEnabled,
}: {
  draft: CheckinDraft;
  setDraft: (d: CheckinDraft) => void;
  textEnabled: boolean;
}) {
  const t = useTranslations("growth.checkin");
  return (
    <div className="flex flex-col gap-4">
      <Card className="flex flex-col gap-3">
        <p className="flex items-center gap-2 text-lead font-semibold text-foreground">
          <Heart aria-hidden className="size-5 text-foreground" />
          {t("momentQuestion")}
        </p>
        <TextAreaField
          label={t("momentQuestion")}
          hideLabel
          placeholder={t("momentPlaceholder")}
          maxLength={LIMITS.reflection}
          counter
          value={draft.reflection}
          disabled={!textEnabled}
          hint={textEnabled ? undefined : t("textUnavailable")}
          onChange={(e) => setDraft({ ...draft, reflection: e.target.value })}
        />
      </Card>
      <div className="flex flex-col gap-2">
        <p id="topics-label" className="text-small font-medium text-foreground">
          {t("topicsLabel")} <span className="font-normal text-muted">({t("optional")})</span>
        </p>
        <ChipGroup
          multiple
          label={t("topicsLabel")}
          options={TOPICS.map((topic) => ({ value: topic, label: t(`topics.${topic}`) }))}
          value={draft.topics}
          onChange={(v) => setDraft({ ...draft, topics: v as Topic[] })}
        />
      </div>
    </div>
  );
}

function toInput(draft: CheckinDraft) {
  return {
    energy: draft.values.energy ?? null,
    calm: draft.values.calm ?? null,
    connection: draft.values.connection ?? null,
    confidence: draft.values.confidence ?? null,
    note: draft.note,
    reflection: draft.reflection,
    topics: draft.topics,
  };
}

/**
 * Check-in (Tafel 03 #2–#4, Master-Prompt §19): Schritt 1 Selbsteinschätzung,
 * Schritt 2 „Dein Moment“, Schritt 3 Sichtbarkeit – nur bei „Jedes Mal entscheiden“
 * und wenn es eine Lehrkraft gibt. Standard ist immer „Nur ich“.
 */
export function CheckinWizard({ shareOptions, textEnabled }: { shareOptions: ShareOption[]; textEnabled: boolean }) {
  const t = useTranslations("growth.checkin");
  const tErr = useTranslations("growth.errors");
  const [step, setStep] = useState(1);
  const [draft, setDraft] = useState<CheckinDraft>(EMPTY);
  const [visibility, setVisibility] = useState("private");
  const [error, setError] = useState<GrowthError | null>(null);
  const [saved, setSaved] = useState<{ id: string; sharedWith: string | null; shareFailed: boolean } | null>(null);
  const [pending, startTransition] = useTransition();
  const totalSteps = shareOptions.length > 0 ? 3 : 2;

  function save() {
    setError(null);
    const shareWith = visibility === "private" ? null : visibility;
    startTransition(async () => {
      const result = await saveCheckinAction({ ...toInput(draft), shareWith });
      if (!result.ok) {
        setError(result.error);
        return;
      }
      const target = shareOptions.find((o) => o.teacherId === shareWith);
      setSaved({
        id: result.id!,
        sharedWith: result.shared && target ? target.teacherName : null,
        shareFailed: Boolean(shareWith) && !result.shared,
      });
    });
  }

  if (saved) {
    return (
      <Card className="flex flex-col items-center gap-4 py-8 text-center" role="status">
        <CheckCircle2 aria-hidden className="size-12 text-success" />
        <h2 className="text-h2">{t("savedTitle")}</h2>
        <p className="flex items-center gap-2 text-body">
          {saved.sharedWith ? <Share2 aria-hidden className="size-4" /> : <Lock aria-hidden className="size-4" />}
          {saved.sharedWith ? t("savedShared", { name: saved.sharedWith }) : t("savedPrivate")}
        </p>
        {saved.shareFailed ? <p className="text-small text-danger">{tErr("shareFailed")}</p> : null}
        <div className="flex w-full flex-col gap-3 sm:w-auto sm:flex-row">
          <Button variant="accent" asChild>
            <Link href={`/progress/entries/${saved.id}`}>{t("viewEntry")}</Link>
          </Button>
          <Button variant="secondary" asChild>
            <Link href="/today">{t("toToday")}</Link>
          </Button>
        </div>
      </Card>
    );
  }

  return (
    <div className="flex flex-col gap-6">
      <StepProgress total={totalSteps} current={step} label={t("stepLabel", { step, total: totalSteps })} />
      {step === 1 ? (
        <section aria-labelledby="checkin-step" className="flex flex-col gap-5">
          <div>
            <h1 id="checkin-step" className="text-h1">
              {t("step1Title")}
            </h1>
            <p className="text-body">{t("step1Text")}</p>
          </div>
          <ValuesFields draft={draft} setDraft={setDraft} textEnabled={textEnabled} />
          <div className="flex flex-col gap-3 sm:flex-row">
            <Button variant="accent" onClick={() => setStep(2)}>
              {t("next")}
            </Button>
            <Button
              variant="ghost"
              onClick={() => {
                setDraft({ ...draft, values: {}, note: "" });
                setStep(2);
              }}
            >
              {t("skip")}
            </Button>
          </div>
        </section>
      ) : step === 2 ? (
        <section aria-labelledby="checkin-step" className="flex flex-col gap-5">
          <div>
            <h1 id="checkin-step" className="text-h1">
              {t("step2Title")}
            </h1>
            <p className="text-body">{t("step2Text")}</p>
          </div>
          <MomentFields draft={draft} setDraft={setDraft} textEnabled={textEnabled} />
          <SupportNote />
          {error ? (
            <p role="alert" className="text-small text-danger">
              {tErr(error)}
            </p>
          ) : null}
          <div className="flex flex-col gap-3 sm:flex-row">
            {shareOptions.length > 0 ? (
              <Button variant="accent" onClick={() => setStep(3)}>
                {t("next")}
              </Button>
            ) : (
              <Button variant="accent" onClick={save} loading={pending} loadingLabel={t("saving")}>
                {t("save")}
              </Button>
            )}
            <Button variant="ghost" onClick={() => setStep(1)}>
              {t("back")}
            </Button>
          </div>
        </section>
      ) : (
        <section aria-labelledby="checkin-step" className="flex flex-col gap-5">
          <div>
            <h1 id="checkin-step" className="text-h1">
              {t("step3Title")}
            </h1>
            <p className="text-body">{t("step3Text")}</p>
          </div>
          <RadioCardGroup
            label={t("step3Title")}
            value={visibility}
            onValueChange={setVisibility}
            options={[
              { value: "private", title: t("onlyMe"), description: t("onlyMeText"), icon: <Lock /> },
              ...shareOptions.map((o) => ({
                value: o.teacherId,
                title: t("shareWith", { name: o.teacherName }),
                description: t("shareWithText", { className: o.className }),
                icon: <Share2 />,
              })),
            ]}
          />
          {error ? (
            <p role="alert" className="text-small text-danger">
              {tErr(error)}
            </p>
          ) : null}
          <div className="flex flex-col gap-3 sm:flex-row">
            <Button
              variant={visibility === "private" ? "primary" : "accent"}
              onClick={save}
              loading={pending}
              loadingLabel={t("saving")}
            >
              {visibility === "private" ? t("savePrivate") : t("shareAndSave")}
            </Button>
            <Button variant="ghost" onClick={() => setStep(2)}>
              {t("back")}
            </Button>
          </div>
        </section>
      )}
    </div>
  );
}

/** Bearbeiten eines eigenen Check-ins (alle Felder auf einer Seite). Teilen wird separat verwaltet. */
export function CheckinEditForm({
  id,
  initial,
  textEnabled,
}: {
  id: string;
  initial: CheckinDraft;
  textEnabled: boolean;
}) {
  const t = useTranslations("growth.checkin");
  const tErr = useTranslations("growth.errors");
  const router = useRouter();
  const { toast } = useToast();
  const [draft, setDraft] = useState(initial);
  const [error, setError] = useState<GrowthError | null>(null);
  const [pending, startTransition] = useTransition();
  return (
    <form
      className="flex flex-col gap-6"
      onSubmit={(e) => {
        e.preventDefault();
        setError(null);
        startTransition(async () => {
          const result = await updateCheckinAction(id, toInput(draft));
          if (!result.ok) {
            setError(result.error);
            return;
          }
          toast({ tone: "success", title: t("updated") });
          router.push(`/progress/entries/${id}`);
        });
      }}
    >
      <section className="flex flex-col gap-3">
        <h2 className="text-h3">{t("step1Title")}</h2>
        <ValuesFields draft={draft} setDraft={setDraft} textEnabled={textEnabled} />
      </section>
      <section className="flex flex-col gap-3">
        <h2 className="text-h3">{t("step2Title")}</h2>
        <MomentFields draft={draft} setDraft={setDraft} textEnabled={textEnabled} />
      </section>
      {error ? (
        <p role="alert" className="text-small text-danger">
          {tErr(error)}
        </p>
      ) : null}
      <div className="flex flex-col gap-3 sm:flex-row">
        <Button type="submit" variant="accent" loading={pending} loadingLabel={t("saving")}>
          {t("saveChanges")}
        </Button>
        <Button variant="secondary" asChild>
          <Link href={`/progress/entries/${id}`}>{t("cancel")}</Link>
        </Button>
      </div>
    </form>
  );
}
