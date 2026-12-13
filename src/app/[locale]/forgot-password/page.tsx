import { useTranslations } from "next-intl";
import { AuthFrame } from "@/features/auth/components/auth-frame";
import { ForgotPasswordForm } from "@/features/auth/components/auth-forms";
import { NotConfiguredNotice } from "@/features/auth/components/not-configured";
import { isSupabaseConfigured } from "@/lib/env";

export default function ForgotPasswordPage() {
  const t = useTranslations("auth.forgot");
  const configured = isSupabaseConfigured();
  return (
    <AuthFrame backHref="/login" title={t("title")} subtitle={t("subtitle")}>
      {!configured ? <NotConfiguredNotice className="mb-6" /> : null}
      <ForgotPasswordForm disabled={!configured} />
      <p className="mt-6 text-center text-small text-muted">{t("studentHint")}</p>
    </AuthFrame>
  );
}
