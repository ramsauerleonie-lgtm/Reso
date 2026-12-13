import { Suspense } from "react";
import { getTranslations } from "next-intl/server";
import { PageSkeleton } from "@/components/layout/page-skeleton";
import { COMMUNITY_ROLES } from "@/components/layout/nav-config";
import { RoleGate } from "@/features/app/components/role-gate";

/** Austausch für Schule und Familie; private Teilnehmer:innen vorerst ohne (freigegeben, Phase 8). */
export default async function AreaLayout({ children }: { children: React.ReactNode }) {
  const t = await getTranslations("common");
  return (
    <Suspense fallback={<PageSkeleton label={t("loading")} />}>
      <RoleGate allowed={COMMUNITY_ROLES}>{children}</RoleGate>
    </Suspense>
  );
}
