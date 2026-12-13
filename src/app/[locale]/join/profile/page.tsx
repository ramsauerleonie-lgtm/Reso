import { Suspense } from "react";
import { getTranslations } from "next-intl/server";
import { locale as rootLocale } from "next/root-params";
import { redirect } from "next/navigation";
import { PageSkeleton } from "@/components/layout/page-skeleton";
import { StepProgress } from "@/components/ui/progress";
import { AuthFrame } from "@/features/auth/components/auth-frame";
import { readJoinToken } from "@/features/auth/join-token";
import { StudentProfileForm } from "@/features/auth/components/student-forms";
import { isSupabaseConfigured } from "@/lib/env";
import { isServerConfigured } from "@/lib/env.server";

export default async function JoinProfilePage() {
  const t = await getTranslations("join");
  return (
    <AuthFrame
      backHref="/join/confirm"
      title={t("profile.title")}
      subtitle={t("profile.subtitle")}
      progress={<StepProgress total={3} current={3} label={t("steps", { current: 3, total: 3 })} />}
    >
      <Suspense fallback={<PageSkeleton label={t("steps", { current: 3, total: 3 })} />}>
        <ProfileContent />
      </Suspense>
    </AuthFrame>
  );
}

async function ProfileContent() {
  const locale = await rootLocale();
  const join = isSupabaseConfigured() && isServerConfigured() ? await readJoinToken() : null;
  if (!join) redirect(`/${locale}/join`);
  return <StudentProfileForm />;
}
