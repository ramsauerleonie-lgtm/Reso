"use client";

import { useTranslations } from "next-intl";
import { Link, usePathname } from "@/i18n/navigation";
import { Logo } from "@/components/brand/logo";
import { Avatar } from "@/components/ui/avatar";
import { cn } from "@/lib/utils";
import type { Role } from "@/lib/roles";
import { PRIMARY_NAV, homeHref, isActive, secondaryNavFor, type NavItem } from "./nav-config";
import { SignOutButton } from "./sign-out-button";

type SidebarProps = {
  role: Role;
  userName: string;
  userMeta?: string;
  unreadCount?: number;
  unreadMessages?: number;
  hrefPrefix?: string;
  onSignOut: () => void | Promise<void>;
};

/** Permanent desktop sidebar (lg+), same destinations as the mobile tab bar plus extras. */
export function Sidebar({
  role,
  userName,
  userMeta,
  unreadCount = 0,
  unreadMessages = 0,
  hrefPrefix = "",
  onSignOut,
}: SidebarProps) {
  const t = useTranslations("nav");
  const tc = useTranslations("common");
  const pathname = usePathname();
  const withPrefix = (items: NavItem[]) => items.map((i) => ({ ...i, href: hrefPrefix + i.href }));
  const primary = withPrefix(PRIMARY_NAV[role]);
  const secondary = withPrefix(secondaryNavFor(role));

  const renderItem = (item: NavItem, all: NavItem[], badge?: number) => {
    const active = isActive(item, pathname, all);
    const Icon = item.icon;
    return (
      <li key={item.key}>
        <Link
          href={item.href}
          aria-current={active ? "page" : undefined}
          className={cn(
            "relative flex h-11 items-center gap-3 rounded-md px-3 text-small transition-colors",
            active
              ? "bg-surface-selected font-semibold text-foreground before:absolute before:inset-y-2 before:left-0 before:w-[3px] before:rounded-full before:bg-primary"
              : "text-base hover:bg-surface-muted hover:text-foreground",
          )}
        >
          <Icon
            aria-hidden
            className="size-5"
            strokeWidth={active ? 2 : 1.75}
            fill={active && item.fillWhenActive ? "currentColor" : "none"}
          />
          <span className="flex-1">{t(item.key)}</span>
          {badge ? (
            <span className="tabular grid min-w-5 place-items-center rounded-full bg-primary px-1.5 text-caption font-semibold text-primary-foreground">
              {badge}
              <span className="sr-only"> {t("unread")}</span>
            </span>
          ) : null}
        </Link>
      </li>
    );
  };

  return (
    <aside className="fixed inset-y-0 left-0 z-30 hidden w-(--sidebar-width) flex-col overflow-y-auto border-r border-border bg-surface lg:flex">
      <div className="flex h-20 shrink-0 items-center px-5">
        <Link href={hrefPrefix + homeHref(role)} className="rounded-md">
          <Logo label={tc("logoHome")} />
        </Link>
      </div>
      <nav aria-label={t("mainLabel")} className="px-3">
        <ul className="flex flex-col gap-1">{primary.map((i) => renderItem(i, primary))}</ul>
      </nav>
      <nav aria-label={t("secondaryLabel")} className="mt-6 border-t border-border px-3 pt-4">
        <ul className="flex flex-col gap-1">
          {secondary.map((i) =>
            renderItem(
              i,
              secondary,
              i.key === "notifications" ? unreadCount : i.key === "messages" ? unreadMessages : undefined,
            ),
          )}
        </ul>
      </nav>
      <div className="mt-auto shrink-0 border-t border-border p-3">
        <Link
          href={hrefPrefix + "/profile"}
          className="mb-1 flex items-center gap-3 rounded-md p-2 hover:bg-surface-muted"
        >
          <Avatar name={userName} size="sm" />
          <span className="flex min-w-0 flex-col">
            <span className="truncate text-small font-semibold text-foreground">{userName}</span>
            {userMeta ? <span className="truncate text-caption text-muted">{userMeta}</span> : null}
          </span>
        </Link>
        <SignOutButton onSignOut={onSignOut} />
      </div>
    </aside>
  );
}
