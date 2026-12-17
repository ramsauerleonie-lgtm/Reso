import { Suspense } from "react";
import { getTranslations } from "next-intl/server";
import { connection } from "next/server";
import { Link } from "@/i18n/navigation";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { AuthFrame } from "@/features/auth/components/auth-frame";
import { FormAlert } from "@/features/auth/components/form-alert";
import { DemoRolePicker } from "@/features/demo/components/demo-role-picker";
import { isDemoAccessEnabled } from "@/features/demo/config";

export default async function DemoPage() {
  const t = await getTranslations("demo");
  return (
    <AuthFrame backHref="/" title={t("title")} subtitle={t("text")}>
      <Suspense fallback={<Skeleton className="h-80 w-full" />}>
        <DemoAccess />
      </Suspense>
    </AuthFrame>
  );
}

/** Schalter erst zur Anfragezeit lesen (Laufzeit-Konfiguration, nicht zur Build-Zeit). */
async function DemoAccess() {
  await connection();
  const t = await getTranslations("demo");
  if (!isDemoAccessEnabled()) {
    return (
      <>
        <FormAlert tone="info">{t("disabled")}</FormAlert>
        <Button asChild variant="secondary" size="lg" block className="mt-8">
          <Link href="/">{t("back")}</Link>
        </Button>
      </>
    );
  }
  return (
    <>
      <DemoRolePicker />
      <p className="mt-4 text-small text-body">{t("readOnly")}</p>
    </>
  );
}
