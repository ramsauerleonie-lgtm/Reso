/**
 * iCalendar-Export (RFC 5545) für Termine – ohne Teilnehmende und ohne personenbezogene Daten.
 * Meeting-Links nur, wenn die Abfrage sie für die Person freigibt.
 */

export type IcsEvent = {
  id: string;
  title: string;
  description: string | null;
  location: string | null;
  meetingUrl: string | null;
  startsAt: string;
  endsAt: string;
  status: string;
  updatedAt?: string | null;
};

/** Text nach RFC 5545 §3.3.11 maskieren (Backslash, Semikolon, Komma, Zeilenumbruch). */
export function icsEscape(value: string) {
  return value
    .replace(/\\/g, "\\\\")
    .replace(/;/g, "\\;")
    .replace(/,/g, "\\,")
    .replace(/\r\n|\r|\n/g, "\\n");
}

/** UTC-Zeitstempel im Format 20261214T093000Z. */
export function icsDate(iso: string) {
  return new Date(iso)
    .toISOString()
    .replace(/[-:]/g, "")
    .replace(/\.\d{3}/, "");
}

/** Zeilen über 75 Oktette falten (Fortsetzung mit Leerzeichen), ohne UTF-8-Zeichen zu teilen. */
export function icsFold(line: string) {
  const encoder = new TextEncoder();
  const out: string[] = [];
  let current = "";
  let bytes = 0;
  for (const ch of line) {
    const size = encoder.encode(ch).length;
    const limit = out.length === 0 ? 75 : 74;
    if (bytes + size > limit) {
      out.push(current);
      current = "";
      bytes = 0;
    }
    current += ch;
    bytes += size;
  }
  out.push(current);
  return out.join("\r\n ");
}

export function buildIcs(events: IcsEvent[], options: { name: string; host: string; now?: Date }) {
  const stamp = icsDate((options.now ?? new Date()).toISOString());
  const lines = [
    "BEGIN:VCALENDAR",
    "VERSION:2.0",
    "PRODID:-//RESO//Kalender//DE",
    "CALSCALE:GREGORIAN",
    "METHOD:PUBLISH",
    `X-WR-CALNAME:${icsEscape(options.name)}`,
  ];
  for (const e of events) {
    const description = [e.description ?? "", e.meetingUrl ?? ""].filter(Boolean).join("\n\n");
    lines.push(
      "BEGIN:VEVENT",
      `UID:${e.id}@${options.host}`,
      `DTSTAMP:${e.updatedAt ? icsDate(e.updatedAt) : stamp}`,
      `DTSTART:${icsDate(e.startsAt)}`,
      `DTEND:${icsDate(e.endsAt)}`,
      `SUMMARY:${icsEscape(e.title)}`,
      `STATUS:${e.status === "cancelled" ? "CANCELLED" : "CONFIRMED"}`,
    );
    if (description) lines.push(`DESCRIPTION:${icsEscape(description)}`);
    if (e.location) lines.push(`LOCATION:${icsEscape(e.location)}`);
    if (e.meetingUrl) lines.push(`URL:${e.meetingUrl}`);
    lines.push("END:VEVENT");
  }
  lines.push("END:VCALENDAR");
  return lines.map(icsFold).join("\r\n") + "\r\n";
}
