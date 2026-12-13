import { ChevronRight } from "lucide-react";
import { cn } from "@/lib/utils";

type ListRowProps = {
  icon?: React.ReactNode;
  title: React.ReactNode;
  subtitle?: React.ReactNode;
  /** Right-aligned value, e.g. „Deutsch“, „42 %“, „14“. */
  trailing?: React.ReactNode;
  chevron?: boolean;
  className?: string;
};

/** Content of a settings/profile row (board 10). Wrap in a Link or button for interaction. */
export function ListRowContent({ icon, title, subtitle, trailing, chevron = true, className }: ListRowProps) {
  return (
    <span className={cn("flex min-h-14 w-full items-center gap-3.5 px-4 py-3 text-left", className)}>
      {icon ? (
        <span aria-hidden className="text-foreground [&_svg]:size-5.5 [&_svg]:stroke-[1.6]">
          {icon}
        </span>
      ) : null}
      <span className="flex min-w-0 flex-1 flex-col">
        <span className="truncate text-base text-foreground">{title}</span>
        {subtitle ? <span className="truncate text-small text-muted">{subtitle}</span> : null}
      </span>
      {trailing ? <span className="shrink-0 text-small text-body">{trailing}</span> : null}
      {chevron ? <ChevronRight aria-hidden className="size-5 shrink-0 text-foreground" /> : null}
    </span>
  );
}

/** Groups rows in one card with dividers. */
export function ListGroup({ className, ...props }: React.ComponentProps<"ul">) {
  return (
    <ul
      className={cn(
        "divide-y divide-border overflow-hidden rounded-lg border border-border bg-surface shadow-card",
        "[&>li>a]:block [&>li>a:hover]:bg-surface-muted [&>li>button]:block [&>li>button]:w-full [&>li>button:hover]:bg-surface-muted",
        "[&>li>a:focus-visible]:-outline-offset-2 [&>li>button:focus-visible]:-outline-offset-2",
        className,
      )}
      {...props}
    />
  );
}
