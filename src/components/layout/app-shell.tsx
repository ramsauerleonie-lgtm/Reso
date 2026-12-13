"use client";

import { useTranslations } from "next-intl";
import type { Role } from "@/lib/roles";
import { AppHeader } from "./app-header";
import { BottomNav } from "./bottom-nav";
import { Sidebar } from "./sidebar";

type AppShellProps = {
  role: Role;
  userName: string;
  userMeta?: string;
  unreadCount?: number;
  unreadMessages?: number;
  /** Prefix for all nav hrefs (used by the design-system preview). */
  hrefPrefix?: string;
  onSignOut: () => void | Promise<void>;
  children: React.ReactNode;
};

/**
 * Responsive application frame.
 * Mobile: fixed header + fixed bottom tab bar (safe areas). Desktop (lg+): permanent left sidebar.
 */
export function AppShell({
  role,
  userName,
  userMeta,
  unreadCount,
  unreadMessages,
  hrefPrefix,
  onSignOut,
  children,
}: AppShellProps) {
  const t = useTranslations("common");
  return (
    <div className="min-h-dvh bg-background">
      <a
        href="#main"
        className="sr-only-focusable fixed top-2 left-2 z-[70] rounded-md bg-accent px-4 py-2 text-small font-medium text-accent-foreground"
      >
        {t("skipToContent")}
      </a>
      <Sidebar
        role={role}
        userName={userName}
        userMeta={userMeta}
        unreadCount={unreadCount}
        unreadMessages={unreadMessages}
        hrefPrefix={hrefPrefix}
        onSignOut={onSignOut}
      />
      <div className="lg:pl-(--sidebar-width)">
        <AppHeader
          role={role}
          userName={userName}
          unreadCount={unreadCount}
          unreadMessages={unreadMessages}
          hrefPrefix={hrefPrefix}
        />
        <main
          id="main"
          tabIndex={-1}
          className="page-x mx-auto w-full max-w-xl pt-2 pb-[calc(var(--tabbar-height)+var(--safe-bottom)+1.5rem)] outline-none lg:max-w-(--content-max) lg:pt-10 lg:pb-12"
        >
          {children}
        </main>
      </div>
      <BottomNav role={role} hrefPrefix={hrefPrefix} />
    </div>
  );
}
