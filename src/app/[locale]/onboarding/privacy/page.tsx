import { EyeOff, Hand, Lock } from "lucide-react";
import { getTranslations } from "next-intl/server";
import { Card } from "@/components/ui/card";
import { IconTile } from "@/components/ui/icon-tile";
import { OnboardingFrame } from "@/features/onboarding/components/onboarding-frame";
import { PrivacyForm } from "@/features/onboarding/components/onboarding-forms";

const CARDS = [
  { key: "private", icon: Lock },
  { key: "decide", icon: Hand },
  { key: "trainers", icon: EyeOff },
] as const;

export default async function OnboardingPrivacyPage() {
  const t = await getTranslations("onboarding.privacy");
  return (
    <OnboardingFrame step="privacy" title={t("title")}>
      {() => (
        <>
          <ul className="flex flex-col gap-3">
            {CARDS.map(({ key, icon: Icon }) => (
              <li key={key}>
                <Card className="flex items-start gap-4">
                  <IconTile tone="sky">
                    <Icon />
                  </IconTile>
                  <div className="flex flex-col gap-0.5">
                    <p className="text-base font-semibold text-foreground">{t(`cards.${key}.title`)}</p>
                    <p className="text-small text-body">{t(`cards.${key}.text`)}</p>
                  </div>
                </Card>
              </li>
            ))}
          </ul>
          <p className="mt-4 text-small text-muted">{t("legalNote")}</p>
          <PrivacyForm />
        </>
      )}
    </OnboardingFrame>
  );
}
