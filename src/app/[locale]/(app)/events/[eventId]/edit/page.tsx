import { Suspense } from "react";
import { notFound } from "next/navigation";
import { getTranslations } from "next-intl/server";
import { z } from "zod";
import { PageSkeleton } from "@/components/layout/page-skeleton";
import { PageHeader } from "@/features/app/components/page-header";
import { NoPermission } from "@/features/admin/components/no-permission";
import { EventForm } from "@/features/events/components/event-form";
import { getOrganizerScopes } from "@/features/events/organizer";
import { getEventDetail } from "@/features/events/queries";
import { BackLink } from "@/features/growth/components/back-link";
import { appUser } from "@/lib/auth/session";

type Props = PageProps<"/[locale]/events/[eventId]/edit">;

export default async function EditEventPage({ params }: Props) {
  const t = await getTranslations("common");
  return (
    <Suspense fallback={<PageSkeleton label={t("loading")} />}>
      <EditEvent params={params} />
    </Suspense>
  );
}

async function EditEvent({ params }: Pick<Props, "params">) {
  await appUser();
  const { eventId } = await params;
  if (!z.guid().safeParse(eventId).success) notFound();
  const [event, scopes] = await Promise.all([getEventDetail(eventId), getOrganizerScopes("events")]);
  if (!event) notFound();
  if (!event.canManage) return <NoPermission />;
  const t = await getTranslations("events");
  return (
    <div className="mx-auto flex w-full max-w-2xl flex-col">
      <BackLink href={`/events/${event.id}`} label={t("backToEvent")} />
      <PageHeader title={t("form.editTitle")} />
      <EventForm
        options={scopes}
        initial={{
          id: event.id,
          scope: { scope: event.scope, schoolId: event.schoolId, classId: event.classId, audience: event.audience },
          category: event.category,
          title: event.title,
          description: event.description ?? "",
          location: event.location ?? "",
          meetingUrl: event.meetingUrl ?? "",
          startsAt: event.startsAt,
          endsAt: event.endsAt,
          registration: event.registration,
          capacity: event.capacity,
          registrationClosesAt: event.registrationClosesAt,
        }}
      />
    </div>
  );
}
