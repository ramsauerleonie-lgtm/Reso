import { useTranslations } from "next-intl";
import {
  BookOpenText,
  CheckCircle2,
  ChevronRight,
  FileText,
  Flag,
  Headphones,
  ListChecks,
  NotebookText,
  PlayCircle,
  Users,
  type LucideIcon,
} from "lucide-react";
import { Link } from "@/i18n/navigation";
import { Badge } from "@/components/ui/badge";
import { IconTile } from "@/components/ui/icon-tile";
import { cn } from "@/lib/utils";
import { formatTime } from "../media-utils";
import type { ContentKind, ContentSummary } from "../queries";

export const KIND_ICONS: Record<ContentKind, LucideIcon> = {
  video: PlayCircle,
  audio: Headphones,
  workbook: NotebookText,
  pdf: FileText,
  exercise: ListChecks,
  text: BookOpenText,
  group_task: Users,
  closing: Flag,
};

/** Inhaltszeile im Modul (Tafel 05 #1): Symbol, Art · Dauer, Titel, Status. */
export function ContentRow({ content, href, isNext }: { content: ContentSummary; href: string; isNext: boolean }) {
  const t = useTranslations("programs");
  const Icon = KIND_ICONS[content.kind];
  const meta = [t(`kind.${content.kind}`), content.durationSeconds ? formatTime(content.durationSeconds) : null]
    .filter(Boolean)
    .join(" · ");
  return (
    <Link
      href={href}
      className={cn(
        "flex items-center gap-3.5 rounded-lg border bg-surface px-4 py-3.5 shadow-card hover:border-border-strong",
        "focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring",
        isNext ? "border-[1.5px] border-accent" : "border-border",
      )}
    >
      <IconTile tone={content.status === "completed" ? "green" : isNext ? "gold" : "sky"}>
        <Icon />
      </IconTile>
      <span className="flex min-w-0 flex-1 flex-col gap-1">
        <span className="text-small text-muted">{meta}</span>
        <span className="text-base font-medium text-foreground">{content.title}</span>
        <span>
          {content.status === "completed" ? (
            <Badge tone="success">
              <CheckCircle2 aria-hidden />
              {t("status.completed")}
            </Badge>
          ) : isNext ? (
            <Badge tone="next">{t("status.next")}</Badge>
          ) : content.status === "started" ? (
            <Badge tone="info">{t("status.started")}</Badge>
          ) : (
            <Badge>{t("status.notStarted")}</Badge>
          )}
        </span>
      </span>
      <ChevronRight aria-hidden className="size-5 shrink-0 text-foreground" />
    </Link>
  );
}

/** Klartext mit Absätzen (kein HTML aus der Datenbank). */
export function PlainText({ text, className }: { text: string; className?: string }) {
  return (
    <div className={cn("flex flex-col gap-3 text-base leading-relaxed text-body", className)}>
      {text
        .split(/\n{2,}/)
        .map((p) => p.trim())
        .filter(Boolean)
        .map((p, i) => (
          <p key={i} className="whitespace-pre-line">
            {p}
          </p>
        ))}
    </div>
  );
}

export function BulletList({ items, title }: { items: string[]; title: string }) {
  if (items.length === 0) return null;
  return (
    <section className="flex flex-col gap-2">
      <h2 className="text-h3">{title}</h2>
      <ul className="flex flex-col gap-2">
        {items.map((item, i) => (
          <li key={i} className="flex items-start gap-2.5 text-base text-body">
            <CheckCircle2 aria-hidden className="mt-0.5 size-5 shrink-0 text-accent" />
            {item}
          </li>
        ))}
      </ul>
    </section>
  );
}
