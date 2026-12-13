import { useFormatter, useTranslations } from "next-intl";
import {
  Bell,
  CheckCircle2,
  EyeOff,
  Info,
  ShieldAlert,
  Trash2,
  UserRoundSearch,
  XCircle,
  type LucideIcon,
} from "lucide-react";
import { Link } from "@/i18n/navigation";
import { cn } from "@/lib/utils";
import type { Notice } from "../queries";
import type { NoticeKind } from "../schemas";

const NOTICE_ICONS: Record<NoticeKind, LucideIcon> = {
  approved: CheckCircle2,
  rejected: XCircle,
  hidden: EyeOff,
  removed: Trash2,
  author_revealed: UserRoundSearch,
  restricted: ShieldAlert,
  report_handled: Info,
};

/** Hinweis auf eine aktive, vorübergehende Einschränkung (transparent, mit Ende). */
export function RestrictionNotice({ until }: { until: string }) {
  const t = useTranslations("community.restricted");
  const format = useFormatter();
  return (
    <div role="status" className="flex items-start gap-3 rounded-lg border border-danger bg-danger-surface p-4">
      <ShieldAlert aria-hidden className="mt-0.5 size-5 shrink-0 text-danger" />
      <div className="flex flex-col gap-1">
        <p className="font-semibold text-foreground">{t("title")}</p>
        <p className="text-small text-foreground">
          {t("text", { date: format.dateTime(new Date(until), { dateStyle: "medium", timeStyle: "short" }) })}
        </p>
      </div>
    </div>
  );
}

/** Moderationshinweise (Freigabe, Ausblendung, Aufdeckung, Einschränkung, Rückmeldung zu Meldungen). */
export function NoticeList({ notices }: { notices: Notice[] }) {
  const t = useTranslations("notices");
  const format = useFormatter();
  return (
    <ul className="flex flex-col gap-2">
      {notices.map((n) => {
        const Icon = NOTICE_ICONS[n.kind] ?? Bell;
        const target = n.targetType ? t(`targets.${n.targetType}`) : "";
        const text = t(`kinds.${n.kind}`, {
          target,
          group: n.groupTitle ?? "",
          until: n.until ? format.dateTime(new Date(n.until), { dateStyle: "medium", timeStyle: "short" }) : "",
        });
        const link =
          n.postId && n.groupId && n.kind === "approved" ? `/community/${n.groupId}/posts/${n.postId}` : null;
        return (
          <li
            key={n.id}
            className={cn(
              "flex items-start gap-3 rounded-md border p-3",
              n.read ? "border-border bg-surface" : "border-accent/40 bg-surface-selected",
            )}
          >
            <Icon aria-hidden className="mt-0.5 size-5 shrink-0 text-foreground" />
            <div className="flex min-w-0 flex-1 flex-col gap-1">
              <p className="text-small text-foreground">
                {!n.read ? <span className="sr-only">{t("unread")}: </span> : null}
                {link ? (
                  <Link href={link} className="underline underline-offset-4">
                    {text}
                  </Link>
                ) : (
                  text
                )}
              </p>
              <p className="text-caption text-muted">
                <time dateTime={n.createdAt}>
                  {format.dateTime(new Date(n.createdAt), { dateStyle: "medium", timeStyle: "short" })}
                </time>
              </p>
            </div>
          </li>
        );
      })}
    </ul>
  );
}
