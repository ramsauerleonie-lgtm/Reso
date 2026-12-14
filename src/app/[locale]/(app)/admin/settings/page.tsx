import { Suspense } from "react";
import { getTranslations } from "next-intl/server";
import { PageSkeleton } from "@/components/layout/page-skeleton";
import { PageHeader } from "@/features/app/components/page-header";
import { NoPermission } from "@/features/admin/components/no-permission";
import { SettingsForm } from "@/features/admin/components/user-admin";
import { getMyPermissions, getSettings } from "@/features/admin/queries";
import { appUser } from "@/lib/auth/session";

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
      <SettingsForm weeklyGoal={settings.weeklyGoal} points={settings.points} />
    </>
  );
}
