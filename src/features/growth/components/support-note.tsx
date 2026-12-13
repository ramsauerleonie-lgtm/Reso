import { LifeBuoy } from "lucide-react";
import { useTranslations } from "next-intl";

/**
 * Ruhiger Hilfe-Hinweis (freigegebene Entscheidung Phase 6): allgemein, ohne
 * automatische Auswertung von Texten. Konkrete Hilfsangebote (DE/AT/CH) sind
 * ein gekennzeichneter Platzhalter, bis die Stellen bestätigt sind.
 */
export function SupportNote({ className }: { className?: string }) {
  const t = useTranslations("growth.support");
  return (
    <aside
      aria-label={t("label")}
      className={`flex items-start gap-3 rounded-lg bg-surface-muted p-4 text-small text-body ${className ?? ""}`}
    >
      <LifeBuoy aria-hidden className="mt-0.5 size-5 shrink-0 text-foreground" />
      <div className="flex flex-col gap-1">
        <p>{t("text")}</p>
        <p className="text-muted">{t("placeholder")}</p>
      </div>
    </aside>
  );
}
