import { Link } from "@/i18n/navigation";
import { cn } from "@/lib/utils";

/** Segmentierte Navigation als Links (serverseitig gerendert, z. B. „Woche | Monat“). */
export function LinkTabs({
  label,
  tabs,
  active,
}: {
  label: string;
  tabs: { key: string; href: string; label: string }[];
  active: string;
}) {
  return (
    <nav aria-label={label} className="grid auto-cols-fr grid-flow-col gap-1 rounded-md bg-surface-muted p-1">
      {tabs.map((tab) => (
        <Link
          key={tab.key}
          href={tab.href}
          aria-current={tab.key === active ? "page" : undefined}
          className={cn(
            "grid h-11 place-items-center rounded-[calc(var(--radius-md)-4px)] px-2 text-small font-medium",
            "focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-ring",
            tab.key === active ? "bg-accent text-accent-foreground shadow-card" : "text-body hover:text-foreground",
          )}
        >
          {tab.label}
        </Link>
      ))}
    </nav>
  );
}
