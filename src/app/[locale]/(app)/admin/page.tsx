import { KeyRound, School, TriangleAlert, Users } from "lucide-react";
import { getTranslations } from "next-intl/server";
import { Link } from "@/i18n/navigation";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { IconTile } from "@/components/ui/icon-tile";
import { PageHeader } from "@/features/app/components/page-header";
import { getLicenses, licenseStats } from "@/features/licenses/queries";
import { appUser } from "@/lib/auth/session";
import { createSupabaseServerClient } from "@/lib/supabase/server";

/** Admin-Übersicht: nur Kennzahlen aus Verwaltungsdaten (keine privaten Inhalte). */
export default async function AdminOverviewPage() {
  const t = await getTranslations("admin");
  await appUser();
  const supabase = await createSupabaseServerClient();
  const [{ count: schoolCount }, licenses] = await Promise.all([
    supabase.from("schools").select("id", { count: "exact", head: true }).is("archived_at", null),
    getLicenses(),
  ]);
  const stats = await licenseStats(licenses);
  const tiles = [
    {
      icon: <School />,
      value: schoolCount ?? 0,
      label: t("statSchools"),
      href: "/admin/schools",
      tone: "sky" as const,
    },
    {
      icon: <KeyRound />,
      value: stats.active,
      label: t("statActiveLicenses"),
      href: "/admin/licenses",
      tone: "green" as const,
    },
    {
      icon: <TriangleAlert />,
      value: stats.expiringSoon,
      label: t("statExpiring"),
      href: "/admin/licenses?state=expiring",
      tone: "orange" as const,
    },
    { icon: <Users />, value: stats.seatsUsed, label: t("statSeats"), href: "/admin/licenses", tone: "sky" as const },
  ];
  return (
    <>
      <PageHeader title={t("title")} />
      <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        {tiles.map((s) => (
          <Link key={s.label} href={s.href} className="rounded-lg focus-visible:outline-2 focus-visible:outline-ring">
            <Card className="flex h-full items-center gap-4 hover:border-accent">
              <IconTile tone={s.tone}>{s.icon}</IconTile>
              <div>
                <p className="tabular text-h2 text-foreground">{s.value}</p>
                <p className="text-small text-body">{s.label}</p>
              </div>
            </Card>
          </Link>
        ))}
      </div>
      <div className="mt-8 grid gap-3 sm:grid-cols-2 lg:grid-cols-5">
        <Button asChild variant="secondary" size="lg">
          <Link href="/admin/schools">{t("toSchools")}</Link>
        </Button>
        <Button asChild variant="secondary" size="lg">
          <Link href="/admin/licenses">{t("toLicenses")}</Link>
        </Button>
        <Button asChild variant="secondary" size="lg">
          <Link href="/admin/users">{t("toUsers")}</Link>
        </Button>
        <Button asChild variant="secondary" size="lg">
          <Link href="/moderation">{t("toModeration")}</Link>
        </Button>
        <Button asChild variant="secondary" size="lg">
          <Link href="/admin/projects">{t("toProjects")}</Link>
        </Button>
      </div>
      <p className="mt-8 max-w-2xl text-small text-muted">{t("privacyNote")}</p>
    </>
  );
}
