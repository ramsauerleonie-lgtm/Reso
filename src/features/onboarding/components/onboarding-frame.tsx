import { Suspense } from "react";
import { getTranslations } from "next-intl/server";
import { locale as rootLocale } from "next/root-params";
import { redirect } from "next/navigation";
import { PageSkeleton } from "@/components/layout/page-skeleton";
import { StepProgress } from "@/components/ui/progress";
import { AuthFrame } from "@/features/auth/components/auth-frame";
import { NotConfiguredNotice } from "@/features/auth/components/not-configured";
import { isSupabaseConfigured } from "@/lib/env";
import { requireUser, type AppUser } from "@/lib/auth/session";
import { ONBOARDING_STEPS } from "../constants";

type Step = (typeof ONBOARDING_STEPS)[number];

/** Gemeinsamer Rahmen der Onboarding-Schritte inkl. Zugriffsprüfung. */
export async function OnboardingFrame({
  step,
  title,
  subtitle,
  children,
}: {
  step: Step;
  title: string;
  subtitle?: string;
  children: (user: AppUser) => Promise<React.ReactNode> | React.ReactNode;
}) {
  const t = await getTranslations();
  const current = ONBOARDING_STEPS.indexOf(step) + 1;
  const previous = ONBOARDING_STEPS[current - 2];
  return (
    <AuthFrame
      backHref={previous ? `/onboarding/${previous}` : undefined}
      title={title}
      subtitle={subtitle}
      progress={
        <StepProgress
          total={ONBOARDING_STEPS.length}
          current={current}
          label={t("onboarding.progress", { current, total: ONBOARDING_STEPS.length })}
        />
      }
    >
      {isSupabaseConfigured() ? (
        <Suspense fallback={<PageSkeleton label={t("common.loading")} />}>
          <Guarded step={step}>{children}</Guarded>
        </Suspense>
      ) : (
        <NotConfiguredNotice />
      )}
    </AuthFrame>
  );
}

async function Guarded({
  step,
  children,
}: {
  step: Step;
  children: (user: AppUser) => Promise<React.ReactNode> | React.ReactNode;
}) {
  const locale = await rootLocale();
  const user = await requireUser(locale, `/onboarding/${step}`);
  if (user.roles.length === 0) redirect(`/${locale}/activate`);
  return <>{await children(user)}</>;
}
