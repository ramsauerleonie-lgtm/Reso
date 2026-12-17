import { Suspense } from "react";
import { getTranslations } from "next-intl/server";
import { locale as rootLocale } from "next/root-params";
import { redirect } from "next/navigation";
import { PageSkeleton } from "@/components/layout/page-skeleton";
import { AuthedAppShell } from "@/features/app/components/authed-app-shell";
import { getCommunityStatus } from "@/features/community/queries";
import { DemoBanner } from "@/features/demo/components/demo-banner";
import { getUnreadNotificationCount } from "@/features/notifications/queries";
import { requireUser } from "@/lib/auth/session";

export const metadata = { robots: { index: false, follow: false } };

/** Angemeldeter Bereich: Sitzung prüfen, Rolle/Onboarding erzwingen, AppShell rendern. */
export default async function AppLayout({ children }: LayoutProps<"/[locale]">) {
  const t = await getTranslations();
  // Ohne Datenbank (Modus „nicht verbunden“) leitet requireUser zur Anmeldung,
  // die den entsprechenden Hinweis zeigt.
  return (
    <Suspense fallback={<PageSkeleton label={t("common.loading")} />}>
      <AppFrame>{children}</AppFrame>
    </Suspense>
  );
}

async function AppFrame({ children }: { children: React.ReactNode }) {
  const locale = await rootLocale();
  const user = await requireUser(locale);
  if (user.roles.length === 0) redirect(`/${locale}/activate`);
  if (!user.onboardingCompleted) redirect(`/${locale}/onboarding/privacy`);
  const t = await getTranslations("app.profile.roleNames");
  const meta = user.isDemo ? `${t(user.roleKeys[0] as never)} · DEMO` : t(user.roleKeys[0] as never);
  // Zähler für Hinweise/Nachrichten; ein Fehler darf die App nicht blockieren.
  const [status, unread] = await Promise.all([
    getCommunityStatus().catch(() => null),
    getUnreadNotificationCount().catch(() => 0),
  ]);
  return (
    <AuthedAppShell
      roles={user.roles}
      userName={user.displayName ?? user.username ?? ""}
      userMeta={meta}
      unreadNotices={(status?.unreadNotices ?? 0) + unread}
      unreadMessages={status?.unreadMessages ?? 0}
    >
      {user.isShowcase ? <DemoBanner /> : null}
      {children}
    </AuthedAppShell>
  );
}
