import { Suspense } from "react";
import { getTranslations } from "next-intl/server";
import { PageSkeleton } from "@/components/layout/page-skeleton";
import { AuthFrame } from "@/features/auth/components/auth-frame";
import { ResetPasswordForm } from "@/features/auth/components/auth-forms";
import { FormAlert } from "@/features/auth/components/form-alert";
import { getCurrentUser } from "@/lib/auth/session";

export default async function ResetPasswordPage() {
  const t = await getTranslations();
  return (
    <AuthFrame title={t("auth.reset.title")}>
      <Suspense fallback={<PageSkeleton label={t("common.loading")} />}>
        <ResetContent />
      </Suspense>
    </AuthFrame>
  );
}

async function ResetContent() {
  const t = await getTranslations();
  const user = await getCurrentUser();
  if (!user || user.accountKind === "student") return <FormAlert>{t("auth.reset.noSession")}</FormAlert>;
  return <ResetPasswordForm />;
}
