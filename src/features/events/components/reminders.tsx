import { getFormatter, getTranslations } from "next-intl/server";
import { CalendarClock, ClipboardList } from "lucide-react";
import { Link } from "@/i18n/navigation";
import { getMySurveys } from "@/features/surveys/queries";
import { getMyEventReminders } from "../queries";

/**
 * Hinweise in der App: angemeldete Termine im gewählten Erinnerungsfenster und offene Umfragen.
 * Sachlich, ohne Druck; nichts erscheint, wenn nichts ansteht.
 */
export async function UpcomingHints() {
  const [reminders, surveys] = await Promise.all([getMyEventReminders(), getMySurveys()]);
  const openSurveys = surveys.filter((s) => !s.answered).length;
  if (reminders.length === 0 && openSurveys === 0) return null;
  const t = await getTranslations("events.hints");
  const format = await getFormatter();
  return (
    <ul className="mb-4 flex flex-col gap-2" aria-label={t("label")}>
      {reminders.map((r) => (
        <li key={r.id}>
          <Link
            href={`/events/${r.id}`}
            className="flex items-center gap-3 rounded-lg border border-border bg-surface p-4 hover:border-accent focus-visible:outline-2 focus-visible:outline-ring"
          >
            <CalendarClock aria-hidden className="size-5 shrink-0 text-foreground" />
            <span className="text-foreground">
              {r.status === "cancelled"
                ? t("cancelled", { title: r.title })
                : t("reminder", {
                    title: r.title,
                    date: format.dateTime(new Date(r.startsAt), { dateStyle: "medium", timeStyle: "short" }),
                  })}
            </span>
          </Link>
        </li>
      ))}
      {openSurveys ? (
        <li>
          <Link
            href="/surveys"
            className="flex items-center gap-3 rounded-lg border border-border bg-surface p-4 hover:border-accent focus-visible:outline-2 focus-visible:outline-ring"
          >
            <ClipboardList aria-hidden className="size-5 shrink-0 text-foreground" />
            <span className="text-foreground">{t("surveys", { count: openSurveys })}</span>
          </Link>
        </li>
      ) : null}
    </ul>
  );
}
