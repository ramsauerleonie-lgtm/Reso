import { useTranslations } from "next-intl";
import { FormAlert } from "./form-alert";

/** Hinweis, wenn keine Datenbank verbunden ist (lokale Entwicklung ohne Supabase). */
export function NotConfiguredNotice({ className }: { className?: string }) {
  const t = useTranslations("notConfigured");
  return (
    <FormAlert tone="info" className={className}>
      <p className="font-medium text-foreground">{t("title")}</p>
      <p className="mt-1">{t("text")}</p>
    </FormAlert>
  );
}
