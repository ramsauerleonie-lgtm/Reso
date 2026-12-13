import { useFormatter, useTranslations } from "next-intl";
import { Award, Lock, Sparkles } from "lucide-react";
import { Card } from "@/components/ui/card";
import { IconTile } from "@/components/ui/icon-tile";
import { Progress } from "@/components/ui/progress";
import { cn } from "@/lib/utils";

export type BadgeView = { key: string; threshold: number; progress: number; earnedAt: string | null };

/**
 * Resonanzpunkte (Master-Prompt §28): nur aus Lernaktivität und erreichten Zielen,
 * nie Abzüge, keine Ranglisten, keine Punkte für Check-ins oder Reflexionen.
 */
export function PointsCard({ points, compact = false }: { points: number; compact?: boolean }) {
  const t = useTranslations("growth.achievements");
  return (
    <Card className="flex items-center gap-4">
      <IconTile tone="gold" size={compact ? "md" : "lg"}>
        <Sparkles aria-hidden />
      </IconTile>
      <div className="flex flex-col">
        <p className="text-h2 tabular">{t("points", { count: points })}</p>
        <p className="text-small text-body">{t("pointsText")}</p>
      </div>
    </Card>
  );
}

export function BadgeGrid({ badges }: { badges: BadgeView[] }) {
  const t = useTranslations("growth.achievements");
  const format = useFormatter();
  return (
    <ul className="grid gap-3 sm:grid-cols-2">
      {badges.map((b) => {
        const earned = Boolean(b.earnedAt);
        return (
          <li
            key={b.key}
            className={cn(
              "flex items-start gap-3 rounded-lg border bg-surface p-4 shadow-card",
              earned ? "border-primary" : "border-border",
            )}
          >
            <IconTile tone={earned ? "gold" : "sky"} round>
              {earned ? <Award aria-hidden /> : <Lock aria-hidden />}
            </IconTile>
            <div className="flex min-w-0 flex-1 flex-col gap-1">
              <p className="font-semibold text-foreground">{t(`badges.${b.key}`)}</p>
              {earned ? (
                <p className="text-small text-body">
                  {t("earnedOn", { date: format.dateTime(new Date(b.earnedAt!), { dateStyle: "medium" }) })}
                </p>
              ) : (
                <Progress
                  value={(b.progress / b.threshold) * 100}
                  label={t("progressLabel")}
                  valueText={t("progressOf", { done: b.progress, total: b.threshold })}
                  showLabel
                />
              )}
            </div>
          </li>
        );
      })}
    </ul>
  );
}
