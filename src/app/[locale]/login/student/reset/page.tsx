import { useTranslations } from "next-intl";
import { AuthFrame } from "@/features/auth/components/auth-frame";
import { NotConfiguredNotice } from "@/features/auth/components/not-configured";
import { StudentResetPinForm } from "@/features/auth/components/student-forms";
import { isSupabaseConfigured } from "@/lib/env";

export default function StudentResetPinPage() {
  const t = useTranslations("studentLogin.reset");
  const configured = isSupabaseConfigured();
  return (
    <AuthFrame backHref="/login/student" title={t("title")} subtitle={t("subtitle")}>
      {!configured ? <NotConfiguredNotice className="mb-6" /> : null}
      <StudentResetPinForm disabled={!configured} />
    </AuthFrame>
  );
}
