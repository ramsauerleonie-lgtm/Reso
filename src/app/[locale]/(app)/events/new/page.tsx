import { Suspense } from "react";
import { getTranslations } from "next-intl/server";
import { PageSkeleton } from "@/components/layout/page-skeleton";
import { PageHeader } from "@/features/app/components/page-header";
import { EventForm } from "@/features/events/components/event-form";
import { canOrganize, getOrganizerScopes } from "@/features/events/organizer";
import { NoPermission } from "@/features/admin/components/no-permission";
import { BackLink } from "@/features/growth/components/back-link";
import { appUser } from "@/lib/auth/session";

export default async function NewEventPage() {
  const t = await getTranslations("common");
  return (
    <Suspense fallback={<PageSkeleton label={t("loading")} />}>
      <NewEvent />
    </Suspense>
  );
}

async function NewEvent() {
  await appUser();
  const t = await getTranslations("events");
  const scopes = await getOrganizerScopes("events");
  if (!canOrganize(scopes)) return <NoPermission />;
  return (
    <div className="mx-auto flex w-full max-w-2xl flex-col">
      <BackLink href="/events" label={t("back")} />
      <PageHeader title={t("form.newTitle")} description={t("form.newText")} />
      <EventForm initial={null} options={scopes} />
    </div>
  );
}
