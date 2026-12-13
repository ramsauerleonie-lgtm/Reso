import { getTranslations } from "next-intl/server";
import { Link } from "@/i18n/navigation";
import { cn } from "@/lib/utils";

export const CLASS_TABS = ["overview", "students", "access", "products", "settings"] as const;
export type ClassTab = (typeof CLASS_TABS)[number];

/** Unterbereiche einer Klasse als Links (teilbar, Zurück-Taste funktioniert). */
export async function ClassTabs({ classId, active }: { classId: string; active: ClassTab }) {
  const t = await getTranslations("teach.tabs");
  return (
    <nav aria-label={t("label")} className="-mx-4 overflow-x-auto px-4 sm:mx-0 sm:px-0">
      <ul className="flex min-w-max gap-1 border-b border-border">
        {CLASS_TABS.map((tab) => (
          <li key={tab}>
            <Link
              href={tab === "overview" ? `/teach/classes/${classId}` : `/teach/classes/${classId}?tab=${tab}`}
              aria-current={tab === active ? "page" : undefined}
              className={cn(
                "-mb-px inline-flex h-11 items-center border-b-[3px] px-3.5 text-small font-medium transition-colors",
                tab === active
                  ? "border-primary text-foreground"
                  : "border-transparent text-body hover:border-border-strong hover:text-foreground",
              )}
            >
              {t(tab)}
            </Link>
          </li>
        ))}
      </ul>
    </nav>
  );
}
