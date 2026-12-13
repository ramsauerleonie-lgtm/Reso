"use client";

import { useState, useTransition } from "react";
import { useFormatter, useTranslations } from "next-intl";
import { Eye, MessageCircle, BookHeart } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { PlainText } from "@/features/programs/components/program-views";
import { openSharedEntryAction, type GrowthError } from "../actions";
import type { SharedEntry } from "../queries";
import { CheckinTexts, CheckinValues, TopicBadges, UnreadableNotice } from "./entry-view";

export type SharedRow = {
  shareId: string;
  entryType: "checkin" | "journal";
  ownerName: string;
  className: string;
  sharedAt: string;
  entryUpdatedAt: string | null;
  lastViewedAt: string | null;
};

/**
 * Für Lehrkräfte: einzeln geteilter Eintrag. Inhalte werden erst nach Klick auf
 * „Öffnen“ geladen; jeder Abruf wird protokolliert und ist für die Schüler:in sichtbar.
 */
export function SharedEntryCard({ row }: { row: SharedRow }) {
  const t = useTranslations("growth.teacher");
  const tj = useTranslations("growth.journal");
  const tErr = useTranslations("growth.errors");
  const format = useFormatter();
  const [entry, setEntry] = useState<SharedEntry | null>(null);
  const [error, setError] = useState<GrowthError | null>(null);
  const [pending, startTransition] = useTransition();
  const date = (iso: string) => format.dateTime(new Date(iso), { dateStyle: "medium", timeStyle: "short" });
  const changed = row.lastViewedAt && row.entryUpdatedAt && row.entryUpdatedAt > row.lastViewedAt;

  return (
    <Card className="flex flex-col gap-3">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="flex min-w-0 items-start gap-3">
          {row.entryType === "checkin" ? (
            <MessageCircle aria-hidden className="mt-0.5 size-5 shrink-0" />
          ) : (
            <BookHeart aria-hidden className="mt-0.5 size-5 shrink-0" />
          )}
          <div className="flex min-w-0 flex-col gap-0.5">
            <h2 className="text-base font-semibold text-foreground">
              {t(row.entryType === "checkin" ? "checkinBy" : "journalBy", { name: row.ownerName })}
            </h2>
            <p className="text-small text-body">
              {row.className} · {t("sharedAt", { date: date(row.sharedAt) })}
            </p>
            {row.lastViewedAt ? (
              <p className="text-caption text-muted">{t("lastViewed", { date: date(row.lastViewedAt) })}</p>
            ) : null}
          </div>
        </div>
        <div className="flex flex-wrap gap-2">
          {!row.lastViewedAt ? <Badge tone="next">{t("new")}</Badge> : null}
          {changed ? <Badge tone="info">{t("changed")}</Badge> : null}
        </div>
      </div>
      {entry ? (
        <div className="flex flex-col gap-3 border-t border-border pt-3">
          {entry.unreadable ? <UnreadableNotice /> : null}
          {entry.entryType === "checkin" ? (
            <>
              <CheckinValues values={entry.values} />
              <TopicBadges topics={entry.topics} />
              <CheckinTexts note={entry.note} reflection={entry.reflection} unreadable={false} />
            </>
          ) : (
            <>
              {entry.kind ? <Badge tone="info">{tj(`kinds.${entry.kind}`)}</Badge> : null}
              {entry.title ? <h3 className="text-h3">{entry.title}</h3> : null}
              {entry.body ? <PlainText text={entry.body} /> : null}
            </>
          )}
          <p className="text-caption text-muted">
            {t("written", { date: date(entry.createdAt) })}
            {entry.updatedAt !== entry.createdAt ? ` · ${t("edited", { date: date(entry.updatedAt) })}` : ""}
          </p>
          <Button variant="secondary" size="sm" className="self-start" onClick={() => setEntry(null)}>
            {t("close")}
          </Button>
        </div>
      ) : (
        <div className="flex flex-col gap-2">
          <p className="text-small text-body">{t("openHint")}</p>
          {error ? (
            <p role="alert" className="text-small text-danger">
              {tErr(error)}
            </p>
          ) : null}
          <Button
            variant="accent"
            size="sm"
            className="self-start"
            loading={pending}
            onClick={() =>
              startTransition(async () => {
                setError(null);
                const result = await openSharedEntryAction(row.shareId);
                if (result.ok) setEntry(result.entry);
                else setError(result.error);
              })
            }
          >
            <Eye aria-hidden />
            {t("open")}
          </Button>
        </div>
      )}
    </Card>
  );
}
