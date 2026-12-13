import { Hammer } from "lucide-react";
import { useTranslations } from "next-intl";
import { EmptyState } from "@/components/ui/empty-state";
import { PageHeader } from "./page-header";

/** Ehrlicher Platzhalter für Bereiche späterer Phasen (keine Fake-Inhalte). */
export function ComingSoon({ titleKey }: { titleKey: string }) {
  const t = useTranslations();
  return (
    <>
      <PageHeader title={t(`nav.${titleKey}` as never)} />
      <EmptyState icon={<Hammer />} title={t("app.comingSoonTitle")} description={t("app.comingSoonText")} />
    </>
  );
}
