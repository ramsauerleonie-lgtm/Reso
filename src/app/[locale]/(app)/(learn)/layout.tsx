import { Suspense } from "react";
import { getTranslations } from "next-intl/server";
import { PageSkeleton } from "@/components/layout/page-skeleton";
import { RoleGate } from "@/features/app/components/role-gate";

export default async function AreaLayout({ children }: { children: React.ReactNode }) {
  const t = await getTranslations("common");
  return (
    <Suspense fallback={<PageSkeleton label={t("loading")} />}>
      <RoleGate allowed={["student", "private"]}>{children}</RoleGate>
    </Suspense>
  );
}
