import { Suspense } from "react";
import { getTranslations } from "next-intl/server";
import { PageSkeleton } from "@/components/layout/page-skeleton";
import { PageHeader } from "@/features/app/components/page-header";
import { NoPermission } from "@/features/admin/components/no-permission";
import { SettingsForm } from "@/features/admin/components/user-admin";
import { getMyPermissions, getSettings } from "@/features/admin/queries";
import { AiSettingsForm } from "@/features/integrations/components/ai-settings";
import { appUser } from "@/lib/auth/session";
import { getAiConfig } from "@/lib/integrations/config";

export default async function AdminSettingsPage() {
  const t = await getTranslations("common");
  return (
    <Suspense fallback={<PageSkeleton label={t("loading")} />}>
      <AdminSettings />
    </Suspense>
  );
}

async function AdminSettings() {
  await appUser();
  const t = await getTranslations("adminSettings");
  if (!(await getMyPermissions()).has("settings.manage")) {
    return (
      <>
        <PageHeader title={t("title")} />
        <NoPermission />
      </>
    );
  }
  const settings = await getSettings();
  return (
    <>
      <PageHeader title={t("title")} description={t("intro")} />
      <div className="flex flex-col gap-6">
        <SettingsForm weeklyGoal={settings.weeklyGoal} points={settings.points} />
        <AiSettingsForm initial={settings.ai} providerConfigured={getAiConfig() !== null} />
      </div>
    </>
  );
}
