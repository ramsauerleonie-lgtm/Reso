import { Suspense } from "react";
import { getTranslations } from "next-intl/server";
import { Bell, ChevronRight, ShieldCheck } from "lucide-react";
import { Link } from "@/i18n/navigation";
import { PageSkeleton } from "@/components/layout/page-skeleton";
import { PageHeader } from "@/features/app/components/page-header";
import { appUser } from "@/lib/auth/session";
import { InstallCard } from "@/components/pwa/install-card";

export default async function SettingsPage() {
  const t = await getTranslations("common");
  return (
    <Suspense fallback={<PageSkeleton label={t("loading")} />}>
      <Settings />
    </Suspense>
  );
}

async function Settings() {
  await appUser();
  const t = await getTranslations("notifications.settingsHub");
  const links = [
    { href: "/settings/notifications", icon: Bell, label: t("notifications"), text: t("notificationsText") },
    { href: "/profile/privacy", icon: ShieldCheck, label: t("privacy"), text: t("privacyText") },
  ];
  return (
    <div className="mx-auto flex w-full max-w-2xl flex-col gap-6">
      <PageHeader title={t("title")} />
      <nav className="flex flex-col gap-3" aria-label={t("title")}>
        {links.map(({ href, icon: Icon, label, text }) => (
          <Link
            key={href}
            href={href}
            className="flex items-center justify-between gap-3 rounded-lg border border-border bg-surface p-4 shadow-card hover:border-accent"
          >
            <span className="flex items-start gap-3">
              <Icon aria-hidden className="mt-0.5 size-5 shrink-0 text-foreground" />
              <span className="flex flex-col">
                <span className="font-medium text-foreground">{label}</span>
                <span className="text-small text-body">{text}</span>
              </span>
            </span>
            <ChevronRight aria-hidden className="size-5 shrink-0 text-foreground" />
          </Link>
        ))}
      </nav>
      <InstallCard />
    </div>
  );
}
