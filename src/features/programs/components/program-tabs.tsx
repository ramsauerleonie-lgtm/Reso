import { useTranslations } from "next-intl";
import { Link } from "@/i18n/navigation";
import { cn } from "@/lib/utils";

/** Segment „Meine | Entdecken“ (Tafel 04 #1) als Navigation zwischen zwei Seiten. */
export function ProgramTabs({ active }: { active: "mine" | "discover" }) {
  const t = useTranslations("programs");
  const tabs = [
    { key: "mine", href: "/programs", label: t("tabMine") },
    { key: "discover", href: "/programs/discover", label: t("tabDiscover") },
  ] as const;
  return (
    <nav aria-label={t("tabsLabel")} className="grid grid-cols-2 rounded-md bg-surface-muted p-1">
      {tabs.map((tab) => (
        <Link
          key={tab.key}
          href={tab.href}
          aria-current={tab.key === active ? "page" : undefined}
          className={cn(
            "grid h-11 place-items-center rounded-[calc(var(--radius-md)-4px)] text-small font-medium",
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
