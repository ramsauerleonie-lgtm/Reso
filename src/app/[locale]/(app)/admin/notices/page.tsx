import { Suspense } from "react";
import { getTranslations } from "next-intl/server";
import { PageSkeleton } from "@/components/layout/page-skeleton";
import { PageHeader } from "@/features/app/components/page-header";
import { NoPermission } from "@/features/admin/components/no-permission";
import { getMyPermissions } from "@/features/admin/queries";
import { getOrganizerScopes } from "@/features/events/organizer";
import { AdminNoticeForm } from "@/features/integrations/components/notice-form";
import { appUser } from "@/lib/auth/session";

export default async function AdminNoticesPage() {
  const t = await getTranslations("common");
  return (
    <Suspense fallback={<PageSkeleton label={t("loading")} />}>
      <AdminNotices />
    </Suspense>
  );
}

async function AdminNotices() {
  await appUser();
  const t = await getTranslations("integrations.notices");
  const permissions = await getMyPermissions();
  // Bereiche wie bei Veranstaltungen: global (Super-Admin) bzw. eigene Schulen (Schuladministration).
  const scopes = await getOrganizerScopes("events");
  if (!permissions.has("notices.send") || (!scopes.global && scopes.schools.length === 0)) {
    return (
      <>
        <PageHeader title={t("title")} />
        <NoPermission />
      </>
    );
  }
  return (
    <>
      <PageHeader title={t("title")} description={t("subtitle")} />
      <AdminNoticeForm global={scopes.global} schools={scopes.schools} />
    </>
  );
}
