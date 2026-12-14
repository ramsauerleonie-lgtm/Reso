import { getFormatter, getTranslations } from "next-intl/server";
import { MapPin, Video } from "lucide-react";
import { Link } from "@/i18n/navigation";
import { Badge } from "@/components/ui/badge";
import type { CalendarEvent } from "../queries";

/** Tagesschlüssel in der App-Zeitzone (Europe/Vienna). */
export function dayKey(iso: string) {
  return new Intl.DateTimeFormat("en-CA", { timeZone: "Europe/Vienna" }).format(new Date(iso));
}

export async function EventStatusBadge({ status, isRegistered }: { status: string; isRegistered?: boolean }) {
  const t = await getTranslations("events");
  if (status === "cancelled") return <Badge tone="danger">{t("statuses.cancelled")}</Badge>;
  if (status === "draft") return <Badge tone="outline">{t("statuses.draft")}</Badge>;
  if (isRegistered) return <Badge tone="success">{t("registration.registered")}</Badge>;
  return null;
}

/** Termine nach Tagen gruppiert; keine Teilnehmernamen. */
export async function EventList({ events }: { events: CalendarEvent[] }) {
  const t = await getTranslations("events");
  const format = await getFormatter();
  const days = new Map<string, CalendarEvent[]>();
  for (const e of events) {
    const k = dayKey(e.startsAt);
    days.set(k, [...(days.get(k) ?? []), e]);
  }
  return (
    <div className="flex flex-col gap-6">
      {[...days.entries()].map(([day, list]) => (
        <section key={day} aria-labelledby={`day-${day}`} className="flex flex-col gap-2">
          <h2 id={`day-${day}`} className="text-small font-semibold text-muted">
            {format.dateTime(new Date(list[0]!.startsAt), { weekday: "long", day: "numeric", month: "long" })}
          </h2>
          <ul className="flex flex-col gap-2">
            {list.map((e) => (
              <li key={e.id}>
                <Link
                  href={`/events/${e.id}`}
                  className="flex gap-4 rounded-lg border border-border bg-surface p-4 hover:border-border-strong focus-visible:outline-2 focus-visible:outline-ring"
                >
                  <div className="flex w-14 shrink-0 flex-col text-small tabular text-foreground">
                    <span className="font-semibold">
                      {format.dateTime(new Date(e.startsAt), { timeStyle: "short" })}
                    </span>
                    <span className="text-muted">{format.dateTime(new Date(e.endsAt), { timeStyle: "short" })}</span>
                  </div>
                  <div className="flex min-w-0 flex-1 flex-col gap-1">
                    <p
                      className={
                        e.status === "cancelled" ? "font-medium text-muted line-through" : "font-medium text-foreground"
                      }
                    >
                      {e.title}
                    </p>
                    <p className="flex flex-wrap items-center gap-x-3 gap-y-1 text-caption text-muted">
                      <span>{t(`categories.${e.category}`)}</span>
                      <span>
                        {e.scope === "global"
                          ? t("scope.scopes.global")
                          : e.scope === "school"
                            ? e.schoolName
                            : `${e.className} · ${e.schoolName}`}
                      </span>
                      {e.location ? (
                        <span className="inline-flex items-center gap-1">
                          <MapPin aria-hidden className="size-3.5" />
                          {e.location}
                        </span>
                      ) : null}
                      {e.category === "online_meeting" || e.meetingUrl ? (
                        <span className="inline-flex items-center gap-1">
                          <Video aria-hidden className="size-3.5" />
                          {t("online")}
                        </span>
                      ) : null}
                    </p>
                  </div>
                  <div className="shrink-0">
                    <EventStatusBadge status={e.status} isRegistered={e.isRegistered} />
                  </div>
                </Link>
              </li>
            ))}
          </ul>
        </section>
      ))}
    </div>
  );
}
