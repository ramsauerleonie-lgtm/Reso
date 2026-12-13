import { Suspense } from "react";
import { useTranslations } from "next-intl";
import { Link } from "@/i18n/navigation";
import { StepProgress } from "@/components/ui/progress";
import { AuthFrame } from "@/features/auth/components/auth-frame";
import { NotConfiguredNotice } from "@/features/auth/components/not-configured";
import { ClassCodeForm, ClassCodeFormFromUrl } from "@/features/auth/components/student-forms";
import { isSupabaseConfigured } from "@/lib/env";

export default function JoinPage() {
  const t = useTranslations("join");
  const configured = isSupabaseConfigured();
  return (
    <AuthFrame
      backHref="/start"
      title={t("code.title")}
      subtitle={t("code.subtitle")}
      progress={<StepProgress total={3} current={1} label={t("steps", { current: 1, total: 3 })} />}
    >
      {!configured ? <NotConfiguredNotice className="mb-6" /> : null}
      <Suspense fallback={<ClassCodeForm disabled={!configured} />}>
        <ClassCodeFormFromUrl disabled={!configured} />
      </Suspense>
      <div className="mt-6 flex flex-col items-center gap-4 text-small">
        <Link href="/login/student" className="font-medium text-foreground underline underline-offset-4">
          {t("code.haveAccount")}
        </Link>
        <Link href="/login?as=private" className="font-medium text-foreground underline underline-offset-4">
          {t("code.private")}
        </Link>
      </div>
    </AuthFrame>
  );
}
