import { ShieldOff } from "lucide-react";
import { useTranslations } from "next-intl";
import { EmptyState } from "@/components/ui/empty-state";

/** Hinweis für Admin-Rollen ohne das nötige Recht (die Datenbank prüft ohnehin). */
export function NoPermission() {
  const t = useTranslations("admin");
  return <EmptyState icon={<ShieldOff />} title={t("noPermissionTitle")} description={t("noPermissionText")} />;
}
