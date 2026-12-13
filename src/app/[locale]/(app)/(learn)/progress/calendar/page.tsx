import { Suspense } from "react";
import { connection } from "next/server";
import { getFormatter, getLocale, getTranslations } from "next-intl/server";
import { BookOpen, ChevronLeft, ChevronRight, ListChecks, MessageCircle } from "lucide-react";
import { Link } from "@/i18n/navigation";
import { PageSkeleton } from "@/components/layout/page-skeleton";
import { Card } from "@/components/ui/card";
import { EmptyState } from "@/components/ui/empty-state";
import { ListGroup, ListRowContent } from "@/components/ui/list-row";
import { PageHeader } from "@/features/app/components/page-header";
import { BackLink } from "@/features/growth/components/back-link";
import { getCalendarItems, type CalendarItem } from "@/features/growth/queries";
import { addDays, berlinDate, dayRange, parseMonth } from "@/features/growth/schemas";
import { appUser } from "@/lib/auth/session";
import { cn } from "@/lib/utils";

type Props = PageProps<"/[locale]/progress/calendar">;

export default async function CalendarPage({ searchParams }: Props) {
  const t = await getTranslations("common");
  return (
    <Suspense fallback={<PageSkeleton label={t("loading")} />}>
      <Calendar searchParams={searchParams} />
    </Suspense>
  );
}

const DOT: Record<CalendarItem["type"], string> = {
  checkin: "bg-accent",
  exercise: "bg-primary",
  learning: "bg-success",
};

/** „Dein Verlauf“ (Tafel 08 #2): Monatskalender mit eigenen Check-ins, Übungen und Lernen. */
async function Calendar({ searchParams }: Pick<Props, "searchParams">) {
  await appUser();
  await connection();
  const sp = await searchParams;
  const t = await getTranslations("growth.calendar");
  const format = await getFormatter();
  const locale = await getLocale();
  const today = berlinDate(new Date());
  const { year, month } = parseMonth(typeof sp.month === "string" ? sp.month : undefined, today);
  const mm = String(month).padStart(2, "0");
  const first = `${year}-${mm}-01`;
  const last = addDays(
    `${month === 12 ? year + 1 : year}-${String(month === 12 ? 1 : month + 1).padStart(2, "0")}-01`,
    -1,
  );
  const days = dayRange(first, last);
  const requested = typeof sp.day === "string" && days.includes(sp.day) ? sp.day : null;
  const selected = requested ?? (days.includes(today) ? today : null);

  // Etwas weiteres Fenster (Zeitzonen); Zuordnung zu Tagen erfolgt in Europe/Berlin.
  const items = await getCalendarItems(`${addDays(first, -1)}T00:00:00Z`, `${addDays(last, 2)}T00:00:00Z`, locale);
  const byDay = new Map<string, CalendarItem[]>();
  for (const item of items) {
    const d = berlinDate(new Date(item.at));
    if (!days.includes(d)) continue;
    byDay.set(d, [...(byDay.get(d) ?? []), item]);
  }

  const offset = (new Date(`${first}T12:00:00Z`).getUTCDay() + 6) % 7; // Montag = 0
  const weekdays = Array.from({ length: 7 }, (_, i) =>
    format.dateTime(new Date(Date.UTC(2024, 0, 1 + i)), { weekday: "short", timeZone: "UTC" }),
  );
  const monthLabel = format.dateTime(new Date(`${first}T12:00:00Z`), {
    month: "long",
    year: "numeric",
    timeZone: "UTC",
  });
  const prev = month === 1 ? `${year - 1}-12` : `${year}-${String(month - 1).padStart(2, "0")}`;
  const next = month === 12 ? `${year + 1}-01` : `${year}-${String(month + 1).padStart(2, "0")}`;
  const selectedItems = selected ? (byDay.get(selected) ?? []) : [];
  const cells: (string | null)[] = [...Array.from({ length: offset }, () => null), ...days];
  while (cells.length % 7) cells.push(null);
  const weeks = Array.from({ length: cells.length / 7 }, (_, i) => cells.slice(i * 7, i * 7 + 7));
  const kinds = (list: CalendarItem[]) => [...new Set(list.map((i) => i.type))];

  return (
    <div className="flex flex-col gap-6">
      <div>
        <BackLink href="/progress" label={t("backToProgress")} />
        <PageHeader title={t("title")} description={t("subtitle")} />
      </div>
      <Card className="flex flex-col gap-4">
        <div className="flex items-center justify-between gap-2">
          <Link
            href={`/progress/calendar?month=${prev}`}
            aria-label={t("prevMonth")}
            className="grid size-11 place-items-center rounded-full hover:bg-surface-muted focus-visible:outline-2 focus-visible:outline-ring"
          >
            <ChevronLeft aria-hidden className="size-5" />
          </Link>
          <h2 className="text-h3" aria-live="polite">
            {monthLabel}
          </h2>
          <Link
            href={`/progress/calendar?month=${next}`}
            aria-label={t("nextMonth")}
            className="grid size-11 place-items-center rounded-full hover:bg-surface-muted focus-visible:outline-2 focus-visible:outline-ring"
          >
            <ChevronRight aria-hidden className="size-5" />
          </Link>
        </div>
        <table className="w-full table-fixed border-separate border-spacing-1 text-center">
          <caption className="sr-only">{monthLabel}</caption>
          <thead>
            <tr>
              {weekdays.map((w) => (
                <th key={w} scope="col" className="py-1 text-caption font-medium text-muted">
                  {w}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {weeks.map((week, wi) => (
              <tr key={wi}>
                {week.map((d, di) => {
                  if (!d) return <td key={`e-${di}`} />;
                  const list = byDay.get(d) ?? [];
                  const k = kinds(list);
                  const label = [
                    format.dateTime(new Date(`${d}T12:00:00Z`), { day: "numeric", month: "long", timeZone: "UTC" }),
                    ...k.map((x) => t(`kinds.${x}`)),
                  ].join(", ");
                  return (
                    <td key={d}>
                      <Link
                        href={`/progress/calendar?month=${year}-${mm}&day=${d}`}
                        aria-label={label}
                        aria-current={d === selected ? "date" : undefined}
                        className={cn(
                          "flex min-h-11 flex-col items-center justify-center gap-1 rounded-md text-small text-foreground",
                          "hover:bg-surface-muted focus-visible:outline-2 focus-visible:outline-ring",
                          d === selected && "bg-surface-selected font-semibold ring-1 ring-accent",
                          d === today && d !== selected && "font-semibold underline underline-offset-4",
                        )}
                      >
                        {Number(d.slice(8))}
                        <span className="flex h-1.5 gap-0.5" aria-hidden>
                          {k.map((x) => (
                            <span key={x} className={cn("size-1.5 rounded-full", DOT[x])} />
                          ))}
                        </span>
                      </Link>
                    </td>
                  );
                })}
              </tr>
            ))}
          </tbody>
        </table>
        <ul className="flex flex-wrap gap-4 text-caption text-body" aria-label={t("legend")}>
          {(["checkin", "exercise", "learning"] as const).map((x) => (
            <li key={x} className="flex items-center gap-1.5">
              <span aria-hidden className={cn("size-2.5 rounded-full", DOT[x])} />
              {t(`kinds.${x}`)}
            </li>
          ))}
        </ul>
      </Card>

      <section className="flex flex-col gap-3" aria-labelledby="day-title">
        <h2 id="day-title" className="text-h3">
          {selected
            ? format.dateTime(new Date(`${selected}T12:00:00Z`), {
                weekday: "long",
                day: "numeric",
                month: "long",
                timeZone: "UTC",
              })
            : t("pickDay")}
        </h2>
        {selected && selectedItems.length === 0 ? (
          <EmptyState icon={<MessageCircle />} title={t("emptyDay")} description={t("emptyDayText")} />
        ) : selectedItems.length > 0 ? (
          <ListGroup>
            {selectedItems.map((item, i) => {
              const time = format.dateTime(new Date(item.at), { timeStyle: "short" });
              const icon =
                item.type === "checkin" ? <MessageCircle /> : item.type === "exercise" ? <ListChecks /> : <BookOpen />;
              const title = item.type === "checkin" ? t("kinds.checkin") : (item.title ?? t(`kinds.${item.type}`));
              const href = item.type === "checkin" ? `/progress/entries/${item.id}` : item.href;
              const row = <ListRowContent icon={icon} title={title} subtitle={time} chevron={Boolean(href)} />;
              return <li key={`${item.at}-${i}`}>{href ? <Link href={href}>{row}</Link> : row}</li>;
            })}
          </ListGroup>
        ) : null}
      </section>
    </div>
  );
}
