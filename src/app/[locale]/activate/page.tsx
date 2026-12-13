import { Suspense } from "react";
import { getTranslations } from "next-intl/server";
import { locale as rootLocale } from "next/root-params";
import { PageSkeleton } from "@/components/layout/page-skeleton";
import { AuthFrame } from "@/features/auth/components/auth-frame";
import { ActivateRoleForm } from "@/features/auth/components/auth-forms";
import { NotConfiguredNotice } from "@/features/auth/components/not-configured";
import { isSupabaseConfigured } from "@/lib/env";
import { requireUser } from "@/lib/auth/session";

export default async function ActivatePage() {
  const t = await getTranslations();
  return (
    <AuthFrame title={t("auth.activate.title")} subtitle={t("auth.activate.subtitle")}>
      {isSupabaseConfigured() ? (
        <Suspense fallback={<PageSkeleton label={t("common.loading")} />}>
          <ActivateContent />
        </Suspense>
      ) : (
        <NotConfiguredNotice />
      )}
    </AuthFrame>
  );
}

async function ActivateContent() {
  const locale = await rootLocale();
  const user = await requireUser(locale, "/activate");
  const t = await getTranslations("auth.activate");
  return (
    <>
      <p className="mb-6 text-small text-muted">{t("signedInAs", { name: user.displayName ?? "" })}</p>
      <ActivateRoleForm />
      <p className="mt-6 text-center text-small text-muted">{t("noCode")}</p>
    </>
  );
}
