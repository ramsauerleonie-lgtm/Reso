import { Suspense } from "react";
import { notFound } from "next/navigation";
import { getFormatter, getTranslations } from "next-intl/server";
import { Download, ExternalLink, MapPin, Pencil, Users } from "lucide-react";
import { z } from "zod";
import { Link } from "@/i18n/navigation";
import { PageSkeleton } from "@/components/layout/page-skeleton";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { PageHeader } from "@/features/app/components/page-header";
import { ManageEventPanel, RegistrationPanel } from "@/features/events/components/event-actions";
import { EventStatusBadge } from "@/features/events/components/event-list";
import { getEventDetail, getParticipants } from "@/features/events/queries";
import { BackLink } from "@/features/growth/components/back-link";
import { appUser } from "@/lib/auth/session";

type Props = PageProps<"/[locale]/events/[eventId]">;

export default async function EventPage({ params }: Props) {
  const t = await getTranslations("common");
  return (
    <Suspense fallback={<PageSkeleton label={t("loading")} />}>
      <EventDetailView params={params} />
    </Suspense>
  );
}

async function EventDetailView({ params }: Pick<Props, "params">) {
  await appUser();
  const { eventId } = await params;
  if (!z.uuid().safeParse(eventId).success) notFound();
  const event = await getEventDetail(eventId);
  if (!event) notFound();
  const t = await getTranslations("events");
  const format = await getFormatter();
  const participants = event.canManage ? await getParticipants(event.id) : [];
  const sameDay =
    format.dateTime(new Date(event.startsAt), { dateStyle: "short" }) ===
    format.dateTime(new Date(event.endsAt), { dateStyle: "short" });
  const when = sameDay
    ? `${format.dateTime(new Date(event.startsAt), { dateStyle: "full", timeStyle: "short" })} – ${format.dateTime(new Date(event.endsAt), { timeStyle: "short" })}`
    : `${format.dateTime(new Date(event.startsAt), { dateStyle: "medium", timeStyle: "short" })} – ${format.dateTime(new Date(event.endsAt), { dateStyle: "medium", timeStyle: "short" })}`;
  const where =
    event.scope === "global"
      ? t("scope.scopes.global")
      : event.scope === "school"
        ? event.schoolName
        : `${event.className} · ${event.schoolName}`;
  return (
    <div className="mx-auto flex w-full max-w-3xl flex-col">
      <BackLink href="/events" label={t("back")} />
      <PageHeader
        title={event.title}
        description={`${t(`categories.${event.category}`)} · ${where}`}
        action={<EventStatusBadge status={event.status} />}
      />
      <div className="flex flex-col gap-6">
        <Card className="flex flex-col gap-3">
          <p className="font-medium text-foreground">{when}</p>
          {event.location ? (
            <p className="flex items-center gap-2 text-body">
              <MapPin aria-hidden className="size-4" />
              {event.location}
            </p>
          ) : null}
          {event.meetingUrl ? (
            <Button variant="accent" size="sm" className="self-start" asChild>
              <a href={event.meetingUrl} target="_blank" rel="noopener noreferrer">
                <ExternalLink aria-hidden />
                {t("openMeeting")}
              </a>
            </Button>
          ) : event.hasMeetingUrl ? (
            <p className="text-small text-muted">{t("meetingAfterRegistration")}</p>
          ) : null}
          {event.description ? <p className="whitespace-pre-line text-body">{event.description}</p> : null}
          {event.isDemo ? <Badge tone="outline">{t("demo")}</Badge> : null}
        </Card>

        {event.status === "cancelled" ? (
          <Card muted>
            <p className="text-body">{t("cancelledText")}</p>
          </Card>
        ) : event.registration === "open" && !event.canManage ? (
          <Card className="flex flex-col gap-3">
            <h2 className="text-h3">{t("registration.title")}</h2>
            {event.capacity ? (
              <p className="text-small text-body">
                {t("registration.seats", { free: Math.max(0, event.capacity - event.registeredCount) })}
              </p>
            ) : null}
            {event.registrationClosesAt ? (
              <p className="text-small text-body">
                {t("registration.until", {
                  date: format.dateTime(new Date(event.registrationClosesAt), {
                    dateStyle: "medium",
                    timeStyle: "short",
                  }),
                })}
              </p>
            ) : null}
            <RegistrationPanel
              eventId={event.id}
              isRegistered={event.isRegistered}
              canRegister={event.canRegister}
              remindMinutes={event.remindMinutes}
            />
          </Card>
        ) : null}

        {event.status !== "draft" ? (
          <Button variant="secondary" size="sm" className="self-start" asChild>
            <a href={`/api/calendar/${event.id}`} download>
              <Download aria-hidden />
              {t("exportOne")}
            </a>
          </Button>
        ) : null}

        {event.canManage ? (
          <Card className="flex flex-col gap-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <h2 className="text-h3">{t("manage.title")}</h2>
              <Button variant="secondary" size="sm" asChild>
                <Link href={`/events/${event.id}/edit`}>
                  <Pencil aria-hidden />
                  {t("manage.edit")}
                </Link>
              </Button>
            </div>
            <ManageEventPanel eventId={event.id} status={event.status} registeredCount={event.registeredCount} />
            {event.registration === "open" ? (
              <section aria-labelledby="participants" className="flex flex-col gap-2">
                <h3 id="participants" className="flex items-center gap-2 font-semibold text-foreground">
                  <Users aria-hidden className="size-4" />
                  {t("manage.participants", {
                    count: event.registeredCount,
                    capacity: event.capacity ?? "–",
                  })}
                </h3>
                <p className="text-caption text-muted">{t("manage.participantsHint")}</p>
                {participants.length ? (
                  <ul className="divide-y divide-border rounded-md border border-border">
                    {participants.map((p, i) => (
                      <li key={i} className="flex items-center justify-between gap-3 px-3 py-2 text-small">
                        <span className="text-foreground">{p.name}</span>
                        <span className="text-muted">{t(`scope.roles.${p.role === "admin" ? "admin" : p.role}`)}</span>
                      </li>
                    ))}
                  </ul>
                ) : (
                  <p className="text-small text-body">{t("manage.noParticipants")}</p>
                )}
              </section>
            ) : null}
          </Card>
        ) : null}
      </div>
    </div>
  );
}
