"use client";

import { useLocale } from "next-intl";
import { AppShell } from "@/components/layout/app-shell";
import { usePathname } from "@/i18n/navigation";
import type { Role } from "@/lib/roles";
import { signOutAction } from "@/features/auth/actions";
import { roleForPath } from "../role-for-path";

export function AuthedAppShell({
  roles,
  userName,
  userMeta,
  children,
}: {
  roles: Role[];
  userName: string;
  userMeta?: string;
  children: React.ReactNode;
}) {
  const pathname = usePathname();
  const locale = useLocale();
  return (
    <AppShell
      role={roleForPath(pathname, roles)}
      userName={userName}
      userMeta={userMeta}
      onSignOut={async () => {
        await signOutAction();
        // Harte Navigation: verwirft versteckt gehaltene Seiten (<Activity>) mit persönlichen Daten.
        window.location.replace(`/${locale}`);
      }}
    >
      {children}
    </AppShell>
  );
}
