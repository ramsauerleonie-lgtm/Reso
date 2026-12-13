import { useTranslations } from "next-intl";
import { AlertTriangle, Heart, MessageCircle } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Card } from "@/components/ui/card";
import { IconTile } from "@/components/ui/icon-tile";
import { PlainText } from "@/features/programs/components/program-views";
import { DIMENSIONS, type Dimension, type Topic } from "../schemas";
import { DIMENSION_ICONS, DIMENSION_TONES } from "./dimension-ui";

/** „Deine Werte“ (Tafel 08 #3): je Dimension x von 5 – ohne Bewertung oder Deutung. */
export function CheckinValues({ values }: { values: Record<Dimension, number | null> }) {
  const t = useTranslations("growth.checkin");
  return (
    <ul className="grid gap-3 sm:grid-cols-2">
      {DIMENSIONS.map((d) => {
        const Icon = DIMENSION_ICONS[d];
        const v = values[d];
        return (
          <li key={d} className="flex items-center gap-3 rounded-lg border border-border bg-surface p-3 shadow-card">
            <IconTile tone={DIMENSION_TONES[d]} size="sm">
              <Icon aria-hidden />
            </IconTile>
            <span className="flex-1 text-small font-medium text-foreground">{t(`dimensions.${d}`)}</span>
            <span className="tabular text-base font-semibold text-foreground">
              {v == null ? <span className="font-normal text-muted">{t("notGiven")}</span> : t("valueOf", { value: v })}
            </span>
          </li>
        );
      })}
    </ul>
  );
}

export function TopicBadges({ topics }: { topics: Topic[] }) {
  const t = useTranslations("growth.checkin");
  if (!topics.length) return null;
  return (
    <div className="flex flex-wrap gap-2" aria-label={t("topicsLabel")}>
      {topics.map((topic) => (
        <Badge key={topic} tone="info">
          {t(`topics.${topic}`)}
        </Badge>
      ))}
    </div>
  );
}

export function CheckinTexts({
  note,
  reflection,
  unreadable,
}: {
  note: string | null;
  reflection: string | null;
  unreadable: boolean;
}) {
  const t = useTranslations("growth.checkin");
  return (
    <div className="flex flex-col gap-3">
      {unreadable ? <UnreadableNotice /> : null}
      {note ? (
        <Card className="flex flex-col gap-2">
          <h3 className="flex items-center gap-2 text-small font-semibold text-foreground">
            <MessageCircle aria-hidden className="size-4" />
            {t("noteLabel")}
          </h3>
          <PlainText text={note} />
        </Card>
      ) : null}
      {reflection ? (
        <Card className="flex flex-col gap-2">
          <h3 className="flex items-center gap-2 text-small font-semibold text-foreground">
            <Heart aria-hidden className="size-4" />
            {t("momentQuestion")}
          </h3>
          <PlainText text={reflection} />
        </Card>
      ) : null}
    </div>
  );
}

export function UnreadableNotice() {
  const t = useTranslations("growth.errors");
  return (
    <p className="flex items-center gap-2 rounded-md bg-warning-surface p-3 text-small text-foreground">
      <AlertTriangle aria-hidden className="size-4 shrink-0" />
      {t("unreadable")}
    </p>
  );
}
