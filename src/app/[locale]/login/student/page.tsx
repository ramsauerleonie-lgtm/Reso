import { useTranslations } from "next-intl";
import { Link } from "@/i18n/navigation";
import { AuthFrame } from "@/features/auth/components/auth-frame";
import { NotConfiguredNotice } from "@/features/auth/components/not-configured";
import { StudentLoginForm } from "@/features/auth/components/student-forms";
import { isSupabaseConfigured } from "@/lib/env";

export default function StudentLoginPage() {
  const t = useTranslations("studentLogin");
  const configured = isSupabaseConfigured();
  return (
    <AuthFrame backHref="/" title={t("title")} subtitle={t("subtitle")}>
      {!configured ? <NotConfiguredNotice className="mb-6" /> : null}
      <StudentLoginForm disabled={!configured} />
      <div className="mt-6 flex flex-col items-center gap-4 text-small">
        <Link href="/login/student/reset" className="font-medium text-foreground underline underline-offset-4">
          {t("forgot")}
        </Link>
        <p className="text-body">
          {t("newHere")}{" "}
          <Link href="/join" className="font-medium text-foreground underline underline-offset-4">
            {t("join")}
          </Link>
        </p>
      </div>
      <div className="mt-auto border-t border-border pt-6 text-center text-small">
        <Link href="/login" className="font-medium text-foreground underline underline-offset-4">
          {t("adult")}
        </Link>
      </div>
    </AuthFrame>
  );
}
