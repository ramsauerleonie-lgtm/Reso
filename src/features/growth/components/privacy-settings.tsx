"use client";

import { useState, useTransition } from "react";
import { useFormatter, useTranslations } from "next-intl";
import { Eye, Lock, MessageCircle, BookHeart } from "lucide-react";
import { Link } from "@/i18n/navigation";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { ConfirmDialog } from "@/components/ui/dialog";
import { RadioCardGroup } from "@/components/ui/radio-card";
import { useToast } from "@/components/ui/toast";
import { revokeShareAction, setSharingModeAction } from "../actions";

export type MyShareRow = {
  id: string;
  entryType: "checkin" | "journal";
  entryId: string;
  teacherName: string | null;
  className: string | null;
  createdAt: string;
  revokedAt: string | null;
  views: string[];
};

/** Teilen-Voreinstellung: „Jedes Mal entscheiden“ oder „Immer privat“ (freigegebene Entscheidung). */
export function SharingModeForm({ mode }: { mode: "ask_each_time" | "always_private" }) {
  const t = useTranslations("growth.privacy");
  const tErr = useTranslations("growth.errors");
  const { toast } = useToast();
  const [value, setValue] = useState<string>(mode);
  const [pending, startTransition] = useTransition();
  return (
    <Card className="flex flex-col gap-4">
      <h2 className="text-h3">{t("modeTitle")}</h2>
      <RadioCardGroup
        label={t("modeTitle")}
        value={value}
        onValueChange={setValue}
        options={[
          { value: "ask_each_time", title: t("modeAsk"), description: t("modeAskText") },
          { value: "always_private", title: t("modePrivate"), description: t("modePrivateText") },
        ]}
      />
      <Button
        variant="primary"
        className="self-start"
        disabled={value === mode}
        loading={pending}
        onClick={() =>
          startTransition(async () => {
            const result = await setSharingModeAction(value);
            toast(
              result.ok ? { tone: "success", title: t("modeSaved") } : { tone: "error", title: tErr(result.error) },
            );
          })
        }
      >
        {t("saveMode")}
      </Button>
    </Card>
  );
}

/** Alle eigenen Freigaben mit Zugriffsverlauf; aktive Freigaben können widerrufen werden. */
export function ShareList({ shares }: { shares: MyShareRow[] }) {
  const t = useTranslations("growth.privacy");
  const ts = useTranslations("growth.share");
  const tErr = useTranslations("growth.errors");
  const tc = useTranslations("common");
  const format = useFormatter();
  const { toast } = useToast();
  const date = (iso: string) => format.dateTime(new Date(iso), { dateStyle: "medium", timeStyle: "short" });
  if (shares.length === 0) {
    return (
      <p className="flex items-center gap-2 text-body">
        <Lock aria-hidden className="size-4" />
        {t("noShares")}
      </p>
    );
  }
  return (
    <ul className="flex flex-col gap-3">
      {shares.map((s) => {
        const href = s.entryType === "checkin" ? `/progress/entries/${s.entryId}` : `/growth/journal/${s.entryId}`;
        const name = s.teacherName || ts("teacherFallback");
        return (
          <li key={s.id} className="flex flex-col gap-2 rounded-lg border border-border bg-surface p-4 shadow-card">
            <Link
              href={href}
              className="flex items-center gap-2 font-medium text-foreground underline-offset-4 hover:underline"
            >
              {s.entryType === "checkin" ? (
                <MessageCircle aria-hidden className="size-4" />
              ) : (
                <BookHeart aria-hidden className="size-4" />
              )}
              {t(s.entryType === "checkin" ? "checkinEntry" : "journalEntry")}
            </Link>
            <p className="text-small text-body">
              {ts("sharedWith", { name })}
              {s.className ? ` · ${s.className}` : ""} · {ts("since", { date: date(s.createdAt) })}
            </p>
            {s.revokedAt ? (
              <p className="text-small text-muted">{t("revokedAt", { date: date(s.revokedAt) })}</p>
            ) : null}
            <details className="text-small">
              <summary className="inline-flex min-h-11 cursor-pointer items-center gap-2 text-foreground">
                <Eye aria-hidden className="size-4" />
                {t("views", { count: s.views.length })}
              </summary>
              {s.views.length ? (
                <ul className="mt-1 flex flex-col gap-1 pl-6 text-body">
                  {s.views.map((v) => (
                    <li key={v}>{t("viewedBy", { name, date: date(v) })}</li>
                  ))}
                </ul>
              ) : (
                <p className="pl-6 text-body">{ts("notViewed")}</p>
              )}
            </details>
            {!s.revokedAt ? (
              <ConfirmDialog
                trigger={
                  <Button variant="destructive" size="sm" className="self-start">
                    {ts("revoke")}
                  </Button>
                }
                title={ts("revokeTitle")}
                description={ts("revokeText", { name })}
                confirmLabel={ts("revoke")}
                cancelLabel={tc("cancel")}
                onConfirm={async () => {
                  const result = await revokeShareAction(s.id);
                  toast(
                    result.ok
                      ? { tone: "success", title: ts("revoked") }
                      : { tone: "error", title: tErr(result.error) },
                  );
                }}
              />
            ) : null}
          </li>
        );
      })}
    </ul>
  );
}
