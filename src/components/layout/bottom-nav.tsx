"use client";

import { useTranslations } from "next-intl";
import { Link, usePathname } from "@/i18n/navigation";
import { cn } from "@/lib/utils";
import type { Role } from "@/lib/roles";
import { PRIMARY_NAV, isActive } from "./nav-config";

/**
 * Fixed mobile tab bar with five role-dependent items (board tabs). No hamburger menu.
 * Hidden from lg upwards, where the sidebar takes over.
 */
export function BottomNav({ role, hrefPrefix = "" }: { role: Role; hrefPrefix?: string }) {
  const t = useTranslations("nav");
  const pathname = usePathname();
  const items = PRIMARY_NAV[role].map((i) => ({ ...i, href: hrefPrefix + i.href }));
  return (
    <nav
      aria-label={t("mainLabel")}
      className="fixed inset-x-0 bottom-0 z-40 border-t border-border bg-surface/95 pb-safe shadow-bar backdrop-blur supports-[backdrop-filter]:bg-surface/85 lg:hidden"
    >
      <ul className="mx-auto grid h-(--tabbar-height) max-w-xl grid-cols-5">
        {items.map((item) => {
          const active = isActive(item, pathname, items);
          const Icon = item.icon;
          return (
            <li key={item.key} className="relative">
              <Link
                href={item.href}
                aria-current={active ? "page" : undefined}
                className={cn(
                  "flex h-full flex-col items-center justify-center gap-1 text-[0.72rem] leading-none transition-colors",
                  "focus-visible:-outline-offset-4",
                  active ? "font-semibold text-foreground" : "text-muted hover:text-foreground",
                )}
              >
                <span
                  aria-hidden
                  className={cn(
                    "absolute top-0 left-1/2 h-[3px] w-10 -translate-x-1/2 rounded-b-full transition-opacity",
                    active ? "bg-accent opacity-100" : "opacity-0",
                  )}
                />
                <Icon
                  aria-hidden
                  className="size-6"
                  strokeWidth={active ? 2 : 1.6}
                  fill={active && item.fillWhenActive ? "currentColor" : "none"}
                  fillOpacity={active && item.fillWhenActive ? 1 : 0}
                />
                <span>{t(item.key)}</span>
                {active ? (
                  <span aria-hidden className="size-1 rounded-full bg-primary" />
                ) : (
                  <span aria-hidden className="size-1" />
                )}
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
