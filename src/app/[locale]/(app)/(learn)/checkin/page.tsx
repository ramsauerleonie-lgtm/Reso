import { Suspense } from "react";
import { PageSkeleton } from "@/components/layout/page-skeleton";
import { getTranslations } from "next-intl/server";
import { BackLink } from "@/features/growth/components/back-link";
import { CheckinWizard } from "@/features/growth/components/checkin-form";
import { getShareTargets, privateContentReady } from "@/features/growth/queries";
import { appUser } from "@/lib/auth/session";

/**
 * Freiwilliger Check-in (Tafel 03 #2–#4, Master-Prompt §19). Teilen-Optionen nur,
 * wenn die Voreinstellung „Jedes Mal entscheiden“ ist und eine Lehrkraft existiert
 * (`my_share_targets` prüft beides in der Datenbank).
 */
export default async function CheckinPage() {
  const t = await getTranslations("common");
  return (
    <Suspense fallback={<PageSkeleton label={t("loading")} />}>
      <CheckinContent />
    </Suspense>
  );
}

async function CheckinContent() {
  const t = await getTranslations("growth.checkin");
  await appUser();
  const targets = await getShareTargets();
  return (
    <div className="mx-auto w-full max-w-2xl">
      <BackLink href="/today" label={t("backToToday")} />
      <CheckinWizard shareOptions={targets} textEnabled={privateContentReady()} />
    </div>
  );
}
