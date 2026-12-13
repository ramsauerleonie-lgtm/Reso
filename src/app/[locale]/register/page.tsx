import { Suspense } from "react";
import { getTranslations } from "next-intl/server";
import { Link } from "@/i18n/navigation";
import { PageSkeleton } from "@/components/layout/page-skeleton";
import { AuthFrame } from "@/features/auth/components/auth-frame";
import { RegisterForm } from "@/features/auth/components/auth-forms";
import { NotConfiguredNotice } from "@/features/auth/components/not-configured";
import { isSupabaseConfigured } from "@/lib/env";
import { SIGNUP_ROLES, type SignupRole } from "@/lib/validation/auth";

export default async function RegisterPage({ searchParams }: PageProps<"/[locale]/register">) {
  const t = await getTranslations("common");
  return (
    <Suspense fallback={<PageSkeleton label={t("loading")} />}>
      <RegisterContent searchParams={searchParams} />
    </Suspense>
  );
}

async function RegisterContent({ searchParams }: { searchParams: PageProps<"/[locale]/register">["searchParams"] }) {
  const sp = await searchParams;
  const role = SIGNUP_ROLES.includes(sp.as as SignupRole) ? (sp.as as SignupRole) : undefined;
  const t = await getTranslations();
  const configured = isSupabaseConfigured();
  return (
    <AuthFrame backHref="/login" title={t("auth.register.title")} subtitle={t("auth.register.subtitle")}>
      {!configured ? <NotConfiguredNotice className="mb-6" /> : null}
      <RegisterForm initialRole={role} disabled={!configured} />
      <p className="mt-6 text-center text-small text-body">
        {t("auth.register.haveAccount")}{" "}
        <Link href="/login" className="font-medium text-foreground underline underline-offset-4">
          {t("auth.register.toLogin")}
        </Link>
      </p>
    </AuthFrame>
  );
}
