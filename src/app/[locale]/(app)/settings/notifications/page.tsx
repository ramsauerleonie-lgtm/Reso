import { Suspense } from "react";
import { getTranslations } from "next-intl/server";
import { Info } from "lucide-react";
import { PageSkeleton } from "@/components/layout/page-skeleton";
import { PageHeader } from "@/features/app/components/page-header";
import { BackLink } from "@/features/growth/components/back-link";
import { NotificationSettingsForm } from "@/features/notifications/components/notification-settings";
import { PushDevice } from "@/features/notifications/components/push-device";
import { getNotificationSettings } from "@/features/notifications/queries";
import { appUser } from "@/lib/auth/session";

export default async function NotificationSettingsPage() {
  const t = await getTranslations("common");
  return (
    <Suspense fallback={<PageSkeleton label={t("loading")} />}>
      <NotificationSettings />
    </Suspense>
  );
}

/** Individuelle Einstellungen: je Bereich In-App, E-Mail und Push (E-Mail/Push nur für Erwachsene). */
async function NotificationSettings() {
  await appUser();
  const t = await getTranslations("notifications.settings");
  const settings = await getNotificationSettings();
  const hints: string[] = [];
  if (!settings.emailAllowed && !settings.pushAllowed) hints.push(t("onlyInApp"));
  else {
    if (!settings.emailConfigured) hints.push(t("emailNotConfigured"));
    else if (!settings.emailAllowed) hints.push(t("emailNeedsConfirmation"));
    if (!settings.pushConfigured) hints.push(t("pushNotConfigured"));
  }
  return (
    <div className="mx-auto flex w-full max-w-2xl flex-col gap-6">
      <div>
        <BackLink href="/settings" label={t("back")} />
        <PageHeader title={t("title")} description={t("subtitle")} />
      </div>
      <div className="flex items-start gap-3 rounded-lg border border-border bg-surface-muted p-4">
        <Info aria-hidden className="mt-0.5 size-5 shrink-0 text-foreground" />
        <div className="flex flex-col gap-1 text-small text-foreground">
          <p>{t("principles")}</p>
          {hints.map((h) => (
            <p key={h}>{h}</p>
          ))}
        </div>
      </div>
      {settings.pushAllowed && settings.pushConfigured && settings.pushPublicKey ? (
        <PushDevice publicKey={settings.pushPublicKey} devices={settings.pushDevices} />
      ) : null}
      <NotificationSettingsForm settings={settings} />
    </div>
  );
}
