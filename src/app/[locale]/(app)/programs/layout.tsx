import { Suspense } from "react";
import { getTranslations } from "next-intl/server";
import { PageSkeleton } from "@/components/layout/page-skeleton";
import { RoleGate } from "@/features/app/components/role-gate";

/** Programme: Lernende (Klasse/Lizenz) und Lehrkräfte bzw. Redaktion (Vorschau). Zugriff je Inhalt per RLS. */
export default async function ProgramsLayout({ children }: { children: React.ReactNode }) {
  const t = await getTranslations("common");
  return (
    <Suspense fallback={<PageSkeleton label={t("loading")} />}>
      <RoleGate allowed={["student", "private", "teacher", "admin"]}>{children}</RoleGate>
    </Suspense>
  );
}
