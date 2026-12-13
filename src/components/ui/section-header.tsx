import { cn } from "@/lib/utils";

/** „Für heute … Mehr anzeigen“ row (board 06/07). */
export function SectionHeader({
  title,
  action,
  as: Heading = "h2",
  className,
}: {
  title: string;
  action?: React.ReactNode;
  as?: "h2" | "h3";
  className?: string;
}) {
  return (
    <div className={cn("mb-2.5 flex items-baseline justify-between gap-4", className)}>
      <Heading className="text-base font-semibold">{title}</Heading>
      {action ? <div className="text-small text-muted">{action}</div> : null}
    </div>
  );
}
