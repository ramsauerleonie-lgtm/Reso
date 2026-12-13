"use client";

import { useActionState, useState } from "react";
import { useLocale } from "next-intl";
import { BookOpen, ShieldCheck, SunMedium, Users, Waves, Zap } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { RadioCardGroup } from "@/components/ui/radio-card";
import { SelectTiles } from "@/components/ui/select-tiles";
import { initialActionState } from "@/features/auth/action-state";
import { FormAlert } from "@/features/auth/components/form-alert";
import { useFormMessages } from "@/features/auth/components/use-form-messages";
import { acceptPrivacyAction, saveGoalsAction, saveSharingAction } from "../actions";
import { GOAL_KEYS, MAX_GOALS, SHARING_MODES, type GoalKey, type SharingMode } from "../constants";

function LocaleField() {
  return <input type="hidden" name="locale" value={useLocale()} />;
}

export function PrivacyForm() {
  const [state, action, pending] = useActionState(acceptPrivacyAction, initialActionState);
  const { t, fieldError, formError } = useFormMessages(state);
  return (
    <form action={action} noValidate className="mt-auto flex flex-col gap-5 pt-6">
      <LocaleField />
      {formError ? <FormAlert>{formError}</FormAlert> : null}
      <div className="flex flex-col gap-1.5">
        <Checkbox name="understood" label={t("onboarding.privacy.understood")} />
        {fieldError("understood") ? (
          <p role="alert" className="text-small text-danger">
            {fieldError("understood")}
          </p>
        ) : null}
      </div>
      <Button type="submit" size="lg" block loading={pending}>
        {t("onboarding.privacy.submit")}
      </Button>
    </form>
  );
}

export function SharingForm({ initial }: { initial: SharingMode }) {
  const [state, action, pending] = useActionState(saveSharingAction, initialActionState);
  const { t, formError } = useFormMessages(state);
  const [mode, setMode] = useState<string>(initial);
  return (
    <form action={action} noValidate className="flex flex-1 flex-col gap-5">
      <LocaleField />
      {formError ? <FormAlert>{formError}</FormAlert> : null}
      <RadioCardGroup
        name="sharingMode"
        label={t("onboarding.sharing.legend")}
        value={mode}
        onValueChange={setMode}
        options={SHARING_MODES.map((key) => ({
          value: key,
          title: t(`onboarding.sharing.${key}.title`),
          description: t(`onboarding.sharing.${key}.description`),
        }))}
      />
      <p className="text-small text-body">{t("onboarding.sharing.noAutoShare")}</p>
      <p className="text-small text-muted">{t("onboarding.sharing.changeLater")}</p>
      <Button type="submit" size="lg" block loading={pending} className="mt-auto">
        {t("onboarding.sharing.submit")}
      </Button>
    </form>
  );
}

const GOAL_ICONS: Record<GoalKey, React.ReactNode> = {
  inner_calm: <Waves />,
  energy: <Zap />,
  connection: <Users />,
  confidence: <SunMedium />,
  self_trust: <ShieldCheck />,
  learning: <BookOpen />,
};

export function GoalsForm({ initial }: { initial: GoalKey[] }) {
  const [state, action, pending] = useActionState(saveGoalsAction, initialActionState);
  const { t, fieldError, formError } = useFormMessages(state);
  const [goals, setGoals] = useState<string[]>(initial);
  return (
    <form action={action} noValidate className="flex flex-1 flex-col gap-5">
      <LocaleField />
      {goals.map((goal) => (
        <input key={goal} type="hidden" name="goals" value={goal} />
      ))}
      {formError ? <FormAlert>{formError}</FormAlert> : null}
      {fieldError("goals") ? <FormAlert>{fieldError("goals")}</FormAlert> : null}
      <SelectTiles
        legend={t("onboarding.goals.legend")}
        description={t("onboarding.goals.hint")}
        options={GOAL_KEYS.map((key) => ({
          value: key,
          label: t(`onboarding.goals.items.${key}`),
          icon: GOAL_ICONS[key],
        }))}
        value={goals}
        onChange={setGoals}
        max={MAX_GOALS}
        limitMessage={t("onboarding.goals.limit")}
      />
      <Button type="submit" size="lg" block loading={pending} className="mt-auto">
        {t("onboarding.goals.submit")}
      </Button>
    </form>
  );
}
