"use client";

import { Bell, MessagesSquare } from "lucide-react";
import { useTranslations } from "next-intl";
import { Link } from "@/i18n/navigation";
import { Logo } from "@/components/brand/logo";
import { Avatar } from "@/components/ui/avatar";
import type { Role } from "@/lib/roles";
import { COMMUNITY_ROLES, homeHref } from "./nav-config";

/** Fixed mobile header: logo, notifications, profile avatar (Master-Prompt §6). Hidden on lg+. */
export function AppHeader({
  role,
  userName,
  unreadCount = 0,
  unreadMessages = 0,
  hrefPrefix = "",
}: {
  role: Role;
  userName: string;
  unreadCount?: number;
  unreadMessages?: number;
  hrefPrefix?: string;
}) {
  const t = useTranslations("nav");
  const tc = useTranslations("common");
  return (
    <header className="sticky top-0 z-30 border-b border-transparent bg-background/90 pt-safe backdrop-blur supports-[backdrop-filter]:bg-background/75 lg:hidden">
      <div className="page-x mx-auto flex h-(--header-height) max-w-xl items-center justify-between">
        <Link href={hrefPrefix + homeHref(role)} className="rounded-md">
          <Logo label={tc("logoHome")} />
        </Link>
        <div className="flex items-center gap-1">
          {(COMMUNITY_ROLES as readonly Role[]).includes(role) ? (
            <Link
              href={hrefPrefix + "/messages"}
              aria-label={unreadMessages ? t("messagesUnread", { count: unreadMessages }) : t("messages")}
              className="relative grid size-11 place-items-center rounded-full text-foreground hover:bg-surface-muted"
            >
              <MessagesSquare aria-hidden className="size-6" strokeWidth={1.6} />
              {unreadMessages ? (
                <span
                  aria-hidden
                  className="absolute top-2.5 right-2.5 size-2.5 rounded-full border-2 border-background bg-primary"
                />
              ) : null}
            </Link>
          ) : null}
          <Link
            href={hrefPrefix + "/notifications"}
            aria-label={unreadCount ? t("notificationsUnread", { count: unreadCount }) : t("notifications")}
            className="relative grid size-11 place-items-center rounded-full text-foreground hover:bg-surface-muted"
          >
            <Bell aria-hidden className="size-6" strokeWidth={1.6} />
            {unreadCount ? (
              <span
                aria-hidden
                className="absolute top-2.5 right-2.5 size-2.5 rounded-full border-2 border-background bg-primary"
              />
            ) : null}
          </Link>
          <Link
            href={hrefPrefix + "/profile"}
            aria-label={t("openProfile")}
            className="grid size-11 place-items-center rounded-full"
          >
            <Avatar name={userName} size="sm" />
          </Link>
        </div>
      </div>
    </header>
  );
}
