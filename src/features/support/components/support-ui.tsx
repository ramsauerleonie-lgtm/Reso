import { FileText, ImageIcon, Lock } from "lucide-react";
import { useFormatter, useTranslations } from "next-intl";
import { Link } from "@/i18n/navigation";
import { cn } from "@/lib/utils";
import type { MyTicket, QueueRow, TicketAttachment, TicketMessage } from "../queries";
import { PriorityBadge, TicketStatusBadge } from "./support-forms";

/** Verlauf eines Tickets – Texte nur als Text, nie als HTML. */
export function TicketMessages({ messages }: { messages: TicketMessage[] }) {
  const t = useTranslations("support.thread");
  const format = useFormatter();
  return (
    <ol className="flex flex-col gap-3" aria-label={t("historyLabel")}>
      {messages.map((m) => (
        <li
          key={m.id}
          className={cn(
            "flex flex-col gap-1 rounded-lg border p-4",
            m.isInternal
              ? "border-dashed border-border-strong bg-warning-surface"
              : m.isStaff
                ? "border-border bg-surface-muted"
                : "border-border bg-surface",
          )}
        >
          <p className="flex flex-wrap items-center gap-2 text-caption text-muted">
            {m.isInternal ? <Lock aria-hidden className="size-3.5" /> : null}
            <span className="font-medium text-foreground">
              {m.isInternal
                ? t("internalNote")
                : m.isStaff
                  ? m.author
                    ? t("staffNamed", { name: m.author })
                    : t("staff")
                  : m.isMine
                    ? t("you")
                    : m.author || t("requester")}
            </span>
            <span>{format.dateTime(new Date(m.createdAt), { dateStyle: "medium", timeStyle: "short" })}</span>
          </p>
          <p className="text-base break-words whitespace-pre-wrap text-body">{m.body}</p>
        </li>
      ))}
    </ol>
  );
}

export function TicketAttachments({ attachments }: { attachments: TicketAttachment[] }) {
  const t = useTranslations("support.attachments");
  const format = useFormatter();
  if (attachments.length === 0) return <p className="text-small text-muted">{t("none")}</p>;
  return (
    <ul className="flex flex-col gap-1">
      {attachments.map((a) => {
        const Icon = a.mimeType === "application/pdf" ? FileText : ImageIcon;
        return (
          <li key={a.id}>
            <a
              href={`/api/files/${a.id}?type=support`}
              className="flex min-h-11 items-center gap-2 rounded-md px-2 text-small text-foreground underline-offset-4 hover:underline focus-visible:outline-2 focus-visible:outline-ring"
            >
              <Icon aria-hidden className="size-4 shrink-0 text-muted" />
              <span className="truncate">{a.name || t("unnamed")}</span>
              <span className="shrink-0 text-caption text-muted">
                {format.number(a.sizeBytes / 1024, { maximumFractionDigits: 0 })} KB
              </span>
            </a>
          </li>
        );
      })}
    </ul>
  );
}

export function MyTicketList({ tickets }: { tickets: MyTicket[] }) {
  const t = useTranslations("support");
  const tt = useTranslations("support.topics");
  const format = useFormatter();
  if (tickets.length === 0) return <p className="text-small text-muted">{t("mine.empty")}</p>;
  return (
    <ul className="flex flex-col divide-y divide-border rounded-lg border border-border bg-surface">
      {tickets.map((ticket) => (
        <li key={ticket.id} className="flex flex-wrap items-center gap-2 px-4 py-3">
          <div className="min-w-0 flex-1">
            <Link
              href={`/help/support/${ticket.id}`}
              className="block truncate text-small font-medium text-foreground underline-offset-4 hover:underline focus-visible:outline-2 focus-visible:outline-ring"
            >
              {ticket.subject}
            </Link>
            <p className="text-caption text-muted">
              {tt(ticket.topic)} ·{" "}
              {format.dateTime(new Date(ticket.lastActivityAt), { dateStyle: "medium", timeStyle: "short" })}
              {ticket.hasStaffReply ? ` · ${t("mine.answered")}` : ""}
            </p>
          </div>
          <TicketStatusBadge status={ticket.status} />
        </li>
      ))}
    </ul>
  );
}

export function QueueList({ rows }: { rows: QueueRow[] }) {
  const t = useTranslations("support.queue");
  const tt = useTranslations("support.topics");
  const format = useFormatter();
  if (rows.length === 0) return <p className="text-small text-muted">{t("empty")}</p>;
  return (
    <ul className="flex flex-col divide-y divide-border rounded-lg border border-border bg-surface">
      {rows.map((r) => (
        <li key={r.id} className="flex flex-wrap items-center gap-2 px-4 py-3">
          <div className="min-w-0 flex-1">
            <Link
              href={`/admin/support/${r.id}`}
              className="block truncate text-small font-medium text-foreground underline-offset-4 hover:underline focus-visible:outline-2 focus-visible:outline-ring"
            >
              {r.subject}
            </Link>
            <p className="text-caption text-muted">
              {tt(r.topic)} · {r.requesterName ?? "–"}
              {r.requesterKind === "student" ? ` (${t("student")})` : ""} ·{" "}
              {format.dateTime(new Date(r.lastActivityAt), { dateStyle: "medium", timeStyle: "short" })}
              {r.assigneeName ? ` · ${t("assignedTo", { name: r.assigneeName })}` : ""}
            </p>
          </div>
          {r.isDemo ? <span className="text-caption font-medium text-muted">DEMO</span> : null}
          {r.waitingForStaff ? (
            <span className="text-caption font-medium text-foreground">{t("needsReply")}</span>
          ) : null}
          <PriorityBadge priority={r.priority} />
          <TicketStatusBadge status={r.status} />
        </li>
      ))}
    </ul>
  );
}
