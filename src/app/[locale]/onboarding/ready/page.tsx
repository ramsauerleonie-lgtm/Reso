import { CheckCircle2 } from "lucide-react";
import { getTranslations } from "next-intl/server";
import { locale as rootLocale } from "next/root-params";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { MountainScene } from "@/components/illustrations/scenes";
import { completeOnboardingAction } from "@/features/onboarding/actions";
import { OnboardingFrame } from "@/features/onboarding/components/onboarding-frame";
import { createSupabaseServerClient } from "@/lib/supabase/server";

export default async function OnboardingReadyPage() {
  const t = await getTranslations("onboarding.ready");
  return (
    <OnboardingFrame step="ready" title={t("title")} subtitle={t("subtitle")}>
      {async (user) => {
        const locale = await rootLocale();
        let pendingClass: string | null = null;
        if (user.accountKind === "student") {
          const supabase = await createSupabaseServerClient();
          const { data } = await supabase
            .from("class_memberships")
            .select("status, classes(name)")
            .eq("student_id", user.id)
            .eq("status", "pending")
            .limit(1)
            .maybeSingle();
          pendingClass = data?.classes?.name ?? null;
        }
        return (
          <>
            <div className="relative h-36 overflow-hidden rounded-lg" aria-hidden>
              <MountainScene withSun className="absolute inset-0" />
            </div>
            {pendingClass ? (
              <Card className="mt-4 text-small text-body">{t("pending", { className: pendingClass })}</Card>
            ) : null}
            <h2 className="sr-only">{t("checklist")}</h2>
            <ul className="mt-6 flex flex-col gap-3">
              {(["access", "privacy", "goals"] as const).map((key) => (
                <li key={key} className="flex items-center gap-3 text-base text-foreground">
                  <CheckCircle2 aria-hidden className="size-6 fill-success-fill stroke-surface" />
                  {t(key)}
                </li>
              ))}
            </ul>
            <form action={completeOnboardingAction} className="mt-auto pt-8">
              <input type="hidden" name="locale" value={locale} />
              <Button type="submit" variant="accent" size="lg" block>
                {t("submit")}
              </Button>
            </form>
          </>
        );
      }}
    </OnboardingFrame>
  );
}
