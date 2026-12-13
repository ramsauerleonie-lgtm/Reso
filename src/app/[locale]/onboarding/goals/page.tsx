import { getTranslations } from "next-intl/server";
import { OnboardingFrame } from "@/features/onboarding/components/onboarding-frame";
import { GoalsForm } from "@/features/onboarding/components/onboarding-forms";
import { GOAL_KEYS, type GoalKey } from "@/features/onboarding/constants";
import { createSupabaseServerClient } from "@/lib/supabase/server";

export default async function OnboardingGoalsPage() {
  const t = await getTranslations("onboarding.goals");
  return (
    <OnboardingFrame step="goals" title={t("title")}>
      {async (user) => {
        const supabase = await createSupabaseServerClient();
        const { data } = await supabase.from("user_goals").select("goal_key").eq("user_id", user.id);
        const initial = (data ?? [])
          .map((row) => row.goal_key)
          .filter((key): key is GoalKey => GOAL_KEYS.includes(key as GoalKey));
        return <GoalsForm initial={initial} />;
      }}
    </OnboardingFrame>
  );
}
