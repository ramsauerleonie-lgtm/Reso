import { CheckCircle2, ChevronRight, Headphones, Lock, NotebookText, PlayCircle } from "lucide-react";
import { cn } from "@/lib/utils";

export type ModuleStatus = "locked" | "available" | "started" | "completed";

type ModuleCardProps = {
  number: number;
  title: string;
  status: ModuleStatus;
  media: { video?: boolean; audio?: boolean; workbook?: boolean };
  labels: { video: string; audio: string; workbook: string; status: string };
  /** Current module gets the navy frame (board 04 #4). */
  current?: boolean;
  className?: string;
};

/** Module row: number, title, status, media icons (boards 04 #4, 06 #3). Wrap in a Link when available. */
export function ModuleCard({ number, title, status, media, labels, current, className }: ModuleCardProps) {
  const locked = status === "locked";
  return (
    <div
      className={cn(
        "rounded-lg border bg-surface px-4 py-3.5 shadow-card",
        current ? "border-[1.5px] border-accent" : "border-border",
        locked && "bg-surface-muted/50 shadow-none",
        className,
      )}
    >
      <div className="flex items-center gap-3">
        <span
          aria-hidden
          className={cn(
            "grid size-8 shrink-0 place-items-center rounded-full text-small font-semibold",
            status === "completed" && "bg-success-fill text-white",
            (status === "started" || status === "available") && "bg-accent text-accent-foreground",
            locked && "bg-track text-muted",
          )}
        >
          {number}
        </span>
        <span
          className={cn("min-w-0 flex-1 truncate text-base font-medium", locked ? "text-muted" : "text-foreground")}
        >
          {number} · {title}
        </span>
        <span className="sr-only">{labels.status}</span>
        {status === "completed" ? (
          <CheckCircle2 aria-hidden className="size-6 fill-success-fill text-white" />
        ) : locked ? (
          <Lock aria-hidden className="size-5 text-muted" />
        ) : (
          <ChevronRight aria-hidden className="size-5 text-foreground" />
        )}
      </div>
      <ul className={cn("mt-2.5 flex gap-5 pl-11 text-small", locked ? "text-muted" : "text-body")}>
        {media.video ? (
          <li className="flex items-center gap-1.5">
            <PlayCircle aria-hidden className="size-4.5" strokeWidth={1.6} />
            {labels.video}
          </li>
        ) : null}
        {media.audio ? (
          <li className="flex items-center gap-1.5">
            <Headphones aria-hidden className="size-4.5" strokeWidth={1.6} />
            {labels.audio}
          </li>
        ) : null}
        {media.workbook ? (
          <li className="flex items-center gap-1.5">
            <NotebookText aria-hidden className="size-4.5" strokeWidth={1.6} />
            {labels.workbook}
          </li>
        ) : null}
      </ul>
    </div>
  );
}
