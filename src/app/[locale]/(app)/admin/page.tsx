import { Suspense } from "react";
import {
  Activity,
  BookOpen,
  Flag,
  GraduationCap,
  KeyRound,
  LifeBuoy,
  PencilLine,
  School,
  TriangleAlert,
  Users,
  UsersRound,
} from "lucide-react";
import { getTranslations } from "next-intl/server";
import { Link } from "@/i18n/navigation";
import { PageSkeleton } from "@/components/layout/page-skeleton";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { IconTile } from "@/components/ui/icon-tile";
import { PageHeader } from "@/features/app/components/page-header";
import { getAdminStats, getMyPermissions } from "@/features/admin/queries";
import { getLicenses, licenseStats } from "@/features/licenses/queries";
import { appUser } from "@/lib/auth/session";

export default async function AdminOverviewPage() {
  const t = await getTranslations("common");
  return (
    <Suspense fallback={<PageSkeleton label={t("loading")} />}>
      <AdminOverview />
    </Suspense>
  );
}

type Tile = {
  icon: React.ReactNode;
  value: number;
  label: string;
  href?: string;
  tone: "gold" | "sky" | "navy" | "green" | "orange";
};

/** Admin-Übersicht: nur Kennzahlen aus Verwaltungs- und Lerndaten (keine privaten Inhalte, keine Stimmungen). */
async function AdminOverview() {
  await appUser();
  const t = await getTranslations("admin");
  const [perms, stats] = await Promise.all([getMyPermissions(), getAdminStats()]);
  const has = (p: string) => perms.has(p);
  const license = has("licenses.manage") ? await licenseStats(await getLicenses()) : null;
  const s = stats;
  const tiles: Tile[] = s
    ? [
        {
          icon: <Users />,
          value: s.users,
          label: t("statUsers"),
          href: has("users.read") ? "/admin/users" : undefined,
          tone: "sky",
        },
        { icon: <GraduationCap />, value: s.students, label: t("statStudents"), tone: "sky" },
        { icon: <UsersRound />, value: s.teachers, label: t("statTeachers"), tone: "sky" },
        { icon: <UsersRound />, value: s.parents + s.private, label: t("statAdults"), tone: "sky" },
        {
          icon: <School />,
          value: s.schools,
          label: t("statSchools"),
          href: has("schools.manage") ? "/admin/schools" : undefined,
          tone: "green",
        },
        { icon: <School />, value: s.classes, label: t("statClasses"), tone: "green" },
        { icon: <Activity />, value: s.active_learners_7d, label: t("statActive7d"), tone: "green" },
        {
          icon: <BookOpen />,
          value: s.programs_published,
          label: t("statPrograms"),
          href: has("content.manage") ? "/admin/content" : undefined,
          tone: "navy",
        },
        {
          icon: <PencilLine />,
          value: s.contents_draft,
          label: t("statDrafts"),
          href: has("content.manage") ? "/admin/content" : undefined,
          tone: "navy",
        },
        {
          icon: <LifeBuoy />,
          value: s.tickets_open,
          label: t("statTickets"),
          href: has("support.manage") ? "/admin/support" : undefined,
          tone: "orange",
        },
        {
          icon: <Flag />,
          value: s.reports_open,
          label: t("statReports"),
          href: has("moderation.manage") ? "/moderation" : undefined,
          tone: "orange",
        },
      ]
    : [];
  if (license) {
    tiles.push(
      {
        icon: <KeyRound />,
        value: license.active,
        label: t("statActiveLicenses"),
        href: "/admin/licenses",
        tone: "gold",
      },
      {
        icon: <TriangleAlert />,
        value: license.expiringSoon,
        label: t("statExpiring"),
        href: "/admin/licenses?state=expiring",
        tone: "orange",
      },
      { icon: <Users />, value: license.seatsUsed, label: t("statSeats"), href: "/admin/licenses", tone: "gold" },
    );
  }
  const links = [
    { href: "/admin/content", label: t("toContent"), perm: "content.manage" },
    { href: "/admin/users", label: t("toUsers"), perm: "users.read" },
    { href: "/admin/schools", label: t("toSchools"), perm: "schools.manage" },
    { href: "/admin/licenses", label: t("toLicenses"), perm: "licenses.manage" },
    { href: "/admin/support", label: t("toSupport"), perm: "support.manage" },
    { href: "/moderation", label: t("toModeration"), perm: "moderation.manage" },
    { href: "/admin/projects", label: t("toProjects"), perm: "schools.manage" },
    { href: "/admin/feedback", label: t("toFeedback"), perm: "feedback.read" },
    { href: "/surveys", label: t("toSurveys"), perm: "surveys.manage" },
    { href: "/events", label: t("toEvents"), perm: "events.manage" },
    { href: "/admin/integrations", label: t("toIntegrations"), perm: "licenses.manage" },
    { href: "/admin/notices", label: t("toNotices"), perm: "notices.send" },
    { href: "/admin/settings", label: t("toSettings"), perm: "settings.manage" },
  ].filter((l) => has(l.perm));
  return (
    <>
      <PageHeader title={t("title")} />
      {tiles.length === 0 ? (
        <p className="text-small text-muted">{t("noStats")}</p>
      ) : (
        <ul className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
          {tiles.map((tile) => {
            const body = (
              <Card
                className={
                  tile.href ? "flex h-full items-center gap-4 hover:border-accent" : "flex h-full items-center gap-4"
                }
              >
                <IconTile tone={tile.tone}>{tile.icon}</IconTile>
                <div>
                  <p className="tabular text-h2 text-foreground">{tile.value}</p>
                  <p className="text-small text-body">{tile.label}</p>
                </div>
              </Card>
            );
            return (
              <li key={tile.label}>
                {tile.href ? (
                  <Link
                    href={tile.href}
                    className="block h-full rounded-lg focus-visible:outline-2 focus-visible:outline-ring"
                  >
                    {body}
                  </Link>
                ) : (
                  body
                )}
              </li>
            );
          })}
        </ul>
      )}
      {links.length ? (
        <nav aria-label={t("areasLabel")} className="mt-8 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          {links.map((l) => (
            <Button key={l.href} asChild variant="secondary" size="lg">
              <Link href={l.href}>{l.label}</Link>
            </Button>
          ))}
        </nav>
      ) : null}
      <p className="mt-8 max-w-2xl text-small text-muted">{t("privacyNote")}</p>
    </>
  );
}
