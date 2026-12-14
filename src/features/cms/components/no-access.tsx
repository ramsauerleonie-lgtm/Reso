import { ShieldOff } from "lucide-react";
import { useTranslations } from "next-intl";
import { EmptyState } from "@/components/ui/empty-state";

/** Hinweis für Admins ohne Inhaltsrechte (Rechte werden serverseitig ohnehin geprüft). */
export function CmsNoAccess() {
  const t = useTranslations("cms");
  return <EmptyState icon={<ShieldOff />} title={t("noAccessTitle")} description={t("noAccessText")} />;
}
