import { getTranslations } from "next-intl/server";
import { OnboardingFrame } from "@/features/onboarding/components/onboarding-frame";
import { SharingForm } from "@/features/onboarding/components/onboarding-forms";
import { SHARING_MODES, type SharingMode } from "@/features/onboarding/constants";
import { createSupabaseServerClient } from "@/lib/supabase/server";

export default async function OnboardingSharingPage() {
  const t = await getTranslations("onboarding.sharing");
  return (
    <OnboardingFrame step="sharing" title={t("title")}>
      {async (user) => {
        const supabase = await createSupabaseServerClient();
        const { data } = await supabase
          .from("user_preferences")
          .select("sharing_mode")
          .eq("user_id", user.id)
          .maybeSingle();
        const mode = SHARING_MODES.includes(data?.sharing_mode as SharingMode)
          ? (data!.sharing_mode as SharingMode)
          : "ask_each_time";
        return <SharingForm initial={mode} />;
      }}
    </OnboardingFrame>
  );
}
