import { Suspense } from "react";
import { PageSkeleton } from "@/components/layout/page-skeleton";
import {
  BookOpen,
  ClipboardList,
  GraduationCap,
  Inbox,
  KeyRound,
  MessagesSquare,
  Package,
  School,
  ShieldCheck,
  Users,
  UsersRound,
  FolderKanban,
} from "lucide-react";
import { getFormatter, getTranslations } from "next-intl/server";
import { io } from "next/cache";
import { Link } from "@/i18n/navigation";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { EmptyState } from "@/components/ui/empty-state";
import { IconTile } from "@/components/ui/icon-tile";
import { PageHeader } from "@/features/app/components/page-header";
import { getMyClasses, getMyTeacherSchools, getStudents } from "@/features/classes/queries";
import { appUser } from "@/lib/auth/session";

/**
 * Lehrkräfte-Dashboard (abgeleitet, keine Vorlage). Lernaktivitätsdiagramm und
 * Programmfortschritt folgen mit den Programmen (Phase 5) – hier nur Kennzahlen
 * aus Klassen- und Zugangsdaten, nie aus Check-ins.
 */
export default async function TeachOverviewPage() {
  const t = await getTranslations("common");
  return (
    <Suspense fallback={<PageSkeleton label={t("loading")} />}>
      <TeachOverviewContent />
    </Suspense>
  );
}

async function TeachOverviewContent() {
  const t = await getTranslations("teach");
  const user = await appUser();
  const [schools, classes, students] = await Promise.all([
    getMyTeacherSchools(user.id),
    getMyClasses(user.id),
    getStudents(),
  ]);
  if (schools.length === 0) return <NoSchool />;
  await io();
  const format = await getFormatter();
  const pending = classes.reduce((sum, c) => sum + c.pending, 0);
  const activeAccess = students.filter((s) => s.accessState === "active").length;
  const name = user.displayName ?? "";

  const stats = [
    { icon: <Users />, value: classes.length, label: t("classesCount"), tone: "sky" as const },
    { icon: <GraduationCap />, value: students.length, label: t("studentsCount"), tone: "sky" as const },
    { icon: <KeyRound />, value: activeAccess, label: t("activeAccessCount"), tone: "green" as const },
    {
      icon: <ClipboardList />,
      value: pending,
      label: t("pendingCount"),
      tone: "gold" as const,
      highlight: pending > 0,
    },
  ];
  const quick = [
    { href: "/teach/students", label: t("quick.students"), icon: <GraduationCap aria-hidden /> },
    { href: "/teach/classes", label: t("quick.classes"), icon: <Users aria-hidden /> },
    { href: "/teach/products", label: t("quick.products"), icon: <Package aria-hidden /> },
    { href: "/programs/discover", label: t("quick.programs"), icon: <BookOpen aria-hidden /> },
    { href: "/teach/shared", label: t("quick.shared"), icon: <Inbox aria-hidden /> },
    { href: "/community", label: t("quick.community"), icon: <UsersRound aria-hidden /> },
    { href: "/messages", label: t("quick.messages"), icon: <MessagesSquare aria-hidden /> },
    { href: "/projects", label: t("quick.projects"), icon: <FolderKanban aria-hidden /> },
    { href: "/moderation", label: t("quick.moderation"), icon: <ShieldCheck aria-hidden /> },
  ];

  return (
    <>
      <PageHeader
        title={name ? t("greeting", { name }) : t("overviewTitle")}
        description={`${format.dateTime(new Date(), { dateStyle: "full" })} · ${schools.map((s) => s.name).join(" · ")}`}
      />
      <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
        {stats.map((s) => (
          <Card key={s.label} className="flex items-center gap-4" active={s.highlight}>
            <IconTile tone={s.tone}>{s.icon}</IconTile>
            <div>
              <p className="tabular text-h2 text-foreground">{s.value}</p>
              <p className="text-small text-body">{s.label}</p>
            </div>
          </Card>
        ))}
      </div>

      <section aria-labelledby="quick" className="mt-8">
        <h2 id="quick" className="mb-3 text-h3">
          {t("quickTitle")}
        </h2>
        <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
          {quick.map((q) => (
            <Button key={q.href} asChild variant="secondary" size="lg">
              <Link href={q.href}>
                {q.icon}
                {q.label}
              </Link>
            </Button>
          ))}
        </div>
      </section>

      <section aria-labelledby="my-classes" className="mt-8">
        <h2 id="my-classes" className="mb-3 text-h3">
          {t("classesOverview")}
        </h2>
        {classes.length === 0 ? (
          <EmptyState icon={<Users />} title={t("classes.emptyTitle")} description={t("classes.emptyText")} />
        ) : (
          <ul className="grid gap-3 sm:grid-cols-2">
            {classes.map((c) => (
              <li key={c.id}>
                <Link
                  href={`/teach/classes/${c.id}`}
                  className="flex flex-col gap-1 rounded-lg border border-border bg-surface p-4 shadow-card hover:border-accent"
                >
                  <span className="font-semibold text-foreground">{c.name}</span>
                  <span className="text-small text-body">
                    {[t("classes.members", { count: c.active }), t("classes.productCount", { count: c.products })].join(
                      " · ",
                    )}
                    {c.pending > 0 ? ` · ${t("classes.pending", { count: c.pending })}` : ""}
                  </span>
                </Link>
              </li>
            ))}
          </ul>
        )}
      </section>
    </>
  );
}

async function NoSchool() {
  const t = await getTranslations("teach");
  return (
    <>
      <PageHeader title={t("overviewTitle")} />
      <EmptyState
        icon={<School />}
        title={t("noSchoolTitle")}
        description={t("noSchoolText")}
        action={
          <Button asChild variant="primary" size="md">
            <Link href="/activate">{t("noSchoolAction")}</Link>
          </Button>
        }
      />
    </>
  );
}
