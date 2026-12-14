/** Tageszeit in Europe/Vienna für die Begrüßung (Tafel 03: „Guten Morgen, Mia“). */
export type DayPart = "morning" | "day" | "evening";

export function dayPart(now: Date = new Date()): DayPart {
  const hour = Number(
    new Intl.DateTimeFormat("en-GB", { hour: "numeric", hourCycle: "h23", timeZone: "Europe/Vienna" }).format(now),
  );
  if (hour >= 5 && hour < 11) return "morning";
  if (hour >= 18 || hour < 5) return "evening";
  return "day";
}
