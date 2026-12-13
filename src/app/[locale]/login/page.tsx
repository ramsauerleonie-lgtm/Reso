import { Suspense } from "react";
import { getTranslations } from "next-intl/server";
import { Link } from "@/i18n/navigation";
import { PageSkeleton } from "@/components/layout/page-skeleton";
import { AuthFrame } from "@/features/auth/components/auth-frame";
import { LoginForm } from "@/features/auth/components/auth-forms";
import { FormAlert } from "@/features/auth/components/form-alert";
import { NotConfiguredNotice } from "@/features/auth/components/not-configured";
import { isSupabaseConfigured } from "@/lib/env";
import { safeNextPath } from "@/lib/validation/auth";

const AS = ["teacher", "parent", "private"] as const;
type As = (typeof AS)[number];

export default async function LoginPage({ searchParams }: PageProps<"/[locale]/login">) {
  const t = await getTranslations("common");
  return (
    <Suspense fallback={<PageSkeleton label={t("loading")} />}>
      <LoginContent searchParams={searchParams} />
    </Suspense>
  );
}

async function LoginContent({ searchParams }: { searchParams: PageProps<"/[locale]/login">["searchParams"] }) {
  const sp = await searchParams;
  const as = AS.includes(sp.as as As) ? (sp.as as As) : undefined;
  const next = typeof sp.next === "string" ? safeNextPath(sp.next, "") : "";
  const linkError = sp.error === "link";
  const t = await getTranslations();
  const configured = isSupabaseConfigured();
  const registerRole = as === "private" ? "private_participant" : as;
  return (
    <AuthFrame
      backHref="/start"
      title={t("auth.login.title")}
      subtitle={as ? t(`auth.login.subtitleAs.${as}`) : t("auth.login.subtitle")}
    >
      {!configured ? <NotConfiguredNotice className="mb-6" /> : null}
      {linkError ? <FormAlert className="mb-6">{t("authErrors.linkInvalid")}</FormAlert> : null}
      <LoginForm next={next || undefined} disabled={!configured} />
      <div className="mt-6 flex flex-col items-center gap-4 text-small">
        <Link href="/forgot-password" className="font-medium text-foreground underline underline-offset-4">
          {t("auth.login.forgot")}
        </Link>
        <p className="text-body">
          {t("auth.login.noAccount")}{" "}
          <Link
            href={registerRole ? `/register?as=${registerRole}` : "/register"}
            className="font-medium text-foreground underline underline-offset-4"
          >
            {t("auth.login.register")}
          </Link>
        </p>
      </div>
      <div className="mt-auto flex flex-col items-center gap-1 border-t border-border pt-6 text-center text-small">
        <Link href="/login/student" className="font-medium text-foreground underline underline-offset-4">
          {t("auth.login.student")}
        </Link>
        <p className="text-muted">{t("auth.login.studentHint")}</p>
      </div>
    </AuthFrame>
  );
}
