import { cn } from "@/lib/utils";
import { IconTile } from "./icon-tile";

export function EmptyState({
  icon,
  title,
  description,
  action,
  className,
}: {
  icon: React.ReactNode;
  title: string;
  description?: string;
  action?: React.ReactNode;
  className?: string;
}) {
  return (
    <div
      className={cn(
        "flex flex-col items-center gap-3 rounded-lg border border-dashed border-border-strong px-6 py-10 text-center",
        className,
      )}
    >
      <IconTile size="lg" round>
        {icon}
      </IconTile>
      <h3 className="text-h3">{title}</h3>
      {description ? <p className="max-w-sm text-small text-muted">{description}</p> : null}
      {action ? <div className="mt-2">{action}</div> : null}
    </div>
  );
}
