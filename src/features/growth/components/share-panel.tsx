"use client";

import { useState, useTransition } from "react";
import { useFormatter, useTranslations } from "next-intl";
import { Eye, Lock, Share2, Trash2 } from "lucide-react";
import { Link, useRouter } from "@/i18n/navigation";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { ConfirmDialog, Dialog, DialogContent, DialogTrigger } from "@/components/ui/dialog";
import { RadioCardGroup } from "@/components/ui/radio-card";
import { useToast } from "@/components/ui/toast";
import {
  deleteCheckinAction,
  deleteJournalAction,
  revokeShareAction,
  shareEntryAction,
  type GrowthError,
} from "../actions";
import type { ShareOption } from "./checkin-form";

export type ShareInfo = {
  id: string;
  teacherId: string;
  teacherName: string | null;
  className: string | null;
  createdAt: string;
  revokedAt: string | null;
  views: string[];
};

/**
 * Sichtbarkeit eines Eintrags (Tafel 08 #3): „Nur ich“ oder geteilt mit einer
 * Lehrkraft, Abrufe sichtbar, Freigabe jederzeit widerrufbar.
 */
export function SharePanel({
  type,
  entryId,
  shares,
  targets,
  sharingMode,
}: {
  type: "checkin" | "journal";
  entryId: string;
  shares: ShareInfo[];
  targets: ShareOption[];
  sharingMode: "ask_each_time" | "always_private";
}) {
  const t = useTranslations("growth.share");
  const tErr = useTranslations("growth.errors");
  const tc = useTranslations("common");
  const format = useFormatter();
  const { toast } = useToast();
  const [pending, startTransition] = useTransition();
  const [open, setOpen] = useState(false);
  const [error, setError] = useState<GrowthError | null>(null);
  const active = shares.filter((s) => !s.revokedAt);
  const past = shares.filter((s) => s.revokedAt);
  const available = targets.filter((o) => !active.some((s) => s.teacherId === o.teacherId));
  const [choice, setChoice] = useState(available[0]?.teacherId ?? "");
  const date = (iso: string) => format.dateTime(new Date(iso), { dateStyle: "medium", timeStyle: "short" });
  const teacherLabel = (s: ShareInfo) => s.teacherName || t("teacherFallback");

  return (
    <Card className="flex flex-col gap-4">
      <h2 className="text-h3">{t("title")}</h2>
      {active.length === 0 ? (
        <p className="flex items-center gap-2 text-base text-foreground">
          <Lock aria-hidden className="size-5" />
          {t("onlyMe")}
        </p>
      ) : (
        <ul className="flex flex-col gap-3">
          {active.map((s) => (
            <li key={s.id} className="flex flex-col gap-2 rounded-md border border-border p-3">
              <p className="flex items-center gap-2 font-medium text-foreground">
                <Share2 aria-hidden className="size-4" />
                {t("sharedWith", { name: teacherLabel(s) })}
                {s.className ? <span className="font-normal text-muted">· {s.className}</span> : null}
              </p>
              <p className="text-small text-body">{t("since", { date: date(s.createdAt) })}</p>
              <p className="flex items-center gap-2 text-small text-body">
                <Eye aria-hidden className="size-4" />
                {s.views.length === 0
                  ? t("notViewed")
                  : t("viewed", { count: s.views.length, date: date(s.views[0]!) })}
              </p>
              <ConfirmDialog
                trigger={
                  <Button variant="destructive" size="sm" className="self-start">
                    {t("revoke")}
                  </Button>
                }
                title={t("revokeTitle")}
                description={t("revokeText", { name: teacherLabel(s) })}
                confirmLabel={t("revoke")}
                cancelLabel={tc("cancel")}
                onConfirm={async () => {
                  const result = await revokeShareAction(s.id);
                  toast(
                    result.ok ? { tone: "success", title: t("revoked") } : { tone: "error", title: tErr(result.error) },
                  );
                }}
              />
            </li>
          ))}
        </ul>
      )}

      {sharingMode === "always_private" ? (
        <p className="text-small text-body">
          {t("alwaysPrivate")}{" "}
          <Link href="/profile/privacy" className="font-medium text-foreground underline underline-offset-4">
            {t("settingsLink")}
          </Link>
        </p>
      ) : available.length > 0 ? (
        <Dialog open={open} onOpenChange={setOpen}>
          <DialogTrigger asChild>
            <Button variant="secondary" className="self-start">
              <Share2 aria-hidden />
              {active.length ? t("shareMore") : t("share")}
            </Button>
          </DialogTrigger>
          <DialogContent title={t("dialogTitle")} description={t("dialogText")} closeLabel={tc("close")}>
            <div className="flex flex-col gap-4">
              <RadioCardGroup
                label={t("dialogTitle")}
                value={choice}
                onValueChange={setChoice}
                options={available.map((o) => ({
                  value: o.teacherId,
                  title: o.teacherName,
                  description: o.className,
                }))}
              />
              {error ? (
                <p role="alert" className="text-small text-danger">
                  {tErr(error)}
                </p>
              ) : null}
              <Button
                variant="accent"
                loading={pending}
                disabled={!choice}
                onClick={() =>
                  startTransition(async () => {
                    setError(null);
                    const result = await shareEntryAction({ type, entryId, teacherId: choice });
                    if (!result.ok) {
                      setError(result.error);
                      return;
                    }
                    setOpen(false);
                    toast({ tone: "success", title: t("sharedToast") });
                  })
                }
              >
                {t("confirmShare")}
              </Button>
            </div>
          </DialogContent>
        </Dialog>
      ) : null}

      {past.length > 0 ? (
        <details className="text-small text-body">
          <summary className="cursor-pointer font-medium text-foreground">
            {t("history", { count: past.length })}
          </summary>
          <ul className="mt-2 flex flex-col gap-1">
            {past.map((s) => (
              <li key={s.id}>
                {t("historyLine", {
                  name: teacherLabel(s),
                  from: date(s.createdAt),
                  to: date(s.revokedAt!),
                  count: s.views.length,
                })}
              </li>
            ))}
          </ul>
        </details>
      ) : null}
    </Card>
  );
}

/** Eintrag löschen (mit Bestätigung). Freigaben und Protokoll werden mitgelöscht. */
export function DeleteEntryButton({
  type,
  id,
  redirectTo,
}: {
  type: "checkin" | "journal";
  id: string;
  redirectTo: string;
}) {
  const t = useTranslations("growth.delete");
  const tErr = useTranslations("growth.errors");
  const tc = useTranslations("common");
  const router = useRouter();
  const { toast } = useToast();
  return (
    <ConfirmDialog
      trigger={
        <Button variant="destructive">
          <Trash2 aria-hidden />
          {t("button")}
        </Button>
      }
      title={t("title")}
      description={t("text")}
      confirmLabel={t("button")}
      cancelLabel={tc("cancel")}
      icon={<Trash2 />}
      onConfirm={async () => {
        const result = type === "checkin" ? await deleteCheckinAction(id) : await deleteJournalAction(id);
        if (!result.ok) {
          toast({ tone: "error", title: tErr(result.error) });
          return;
        }
        toast({ tone: "success", title: t("done") });
        router.push(redirectTo);
      }}
    />
  );
}
