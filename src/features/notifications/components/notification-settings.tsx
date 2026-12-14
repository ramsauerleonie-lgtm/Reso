"use client";

import { useState, useTransition } from "react";
import { useTranslations } from "next-intl";
import { Switch } from "@/components/ui/switch";
import { useToast } from "@/components/ui/toast";
import { setNotificationSettingAction } from "../actions";
import type { CategorySetting, NotificationSettings } from "../queries";

type Channel = "inApp" | "email" | "push";

/** Einstellungen je Bereich. E-Mail/Push nur, wenn Konto und Server das erlauben (sonst erklärt). */
export function NotificationSettingsForm({ settings }: { settings: NotificationSettings }) {
  const t = useTranslations("notifications.settings");
  const tErr = useTranslations("notifications.errors");
  const { toast } = useToast();
  const [rows, setRows] = useState<CategorySetting[]>(settings.categories);
  const [pending, startTransition] = useTransition();
  const emailUsable = settings.emailAllowed && settings.emailConfigured;
  const pushUsable = settings.pushAllowed && settings.pushConfigured;

  const update = (index: number, channel: Channel, value: boolean) => {
    const previous = rows;
    const next = rows.map((row, i) => (i === index ? { ...row, [channel]: value } : row));
    setRows(next);
    startTransition(async () => {
      const r = await setNotificationSettingAction(next[index]);
      if (!r.ok) {
        setRows(previous);
        toast({ title: tErr(r.error), tone: "error" });
      } else {
        toast({ title: t("saved"), tone: "success" });
      }
    });
  };

  return (
    <div className="flex flex-col gap-4" aria-busy={pending}>
      {rows.map((row, index) => (
        <fieldset key={row.category} className="flex flex-col gap-1 rounded-lg border border-border bg-surface p-4">
          <legend className="sr-only">{t(`categories.${row.category}.title`)}</legend>
          <p className="font-semibold text-foreground" aria-hidden>
            {t(`categories.${row.category}.title`)}
          </p>
          <p className="text-small text-body">{t(`categories.${row.category}.text`)}</p>
          {row.category === "admin" ? (
            <p className="text-caption text-muted">{t("adminAlwaysInApp")}</p>
          ) : (
            <Switch
              label={t("inApp")}
              checked={row.inApp}
              disabled={pending}
              onCheckedChange={(v) => update(index, "inApp", v)}
            />
          )}
          {emailUsable ? (
            <Switch
              label={t("email")}
              checked={row.email}
              disabled={pending}
              onCheckedChange={(v) => update(index, "email", v)}
            />
          ) : null}
          {pushUsable ? (
            <Switch
              label={t("push")}
              checked={row.push}
              disabled={pending}
              onCheckedChange={(v) => update(index, "push", v)}
            />
          ) : null}
        </fieldset>
      ))}
    </div>
  );
}
