import { Suspense } from "react";
import { PageSkeleton } from "@/components/layout/page-skeleton";
import { getLocale, getTranslations } from "next-intl/server";
import { BookOpen } from "lucide-react";
import { Link } from "@/i18n/navigation";
import { ProgramCard } from "@/components/learning/program-card";
import { Button } from "@/components/ui/button";
import { EmptyState } from "@/components/ui/empty-state";
import { SectionHeader } from "@/components/ui/section-header";
import { PageHeader } from "@/features/app/components/page-header";
import { ProgramTabs } from "@/features/programs/components/program-tabs";
import { getPrograms, type ProgramSummary } from "@/features/programs/queries";
import { appUser } from "@/lib/auth/session";

/** Meine Programme (Tafel 04 #1): zugewiesen über die Klasse bzw. eigene Lizenz. */
export default async function ProgramsPage() {
  const t = await getTranslations("common");
  return (
    <Suspense fallback={<PageSkeleton label={t("loading")} />}>
      <ProgramsContent />
    </Suspense>
  );
}

async function ProgramsContent() {
  const t = await getTranslations("programs");
  const locale = await getLocale();
  const user = await appUser();
  const programs = await getPrograms(locale);
  const assigned = programs.filter((p) => p.mine?.className);
  const licensed = programs.filter((p) => p.mine && !p.mine.className);
  const others = programs.filter((p) => !p.mine);
  const isTeacher = user.roles.includes("teacher") && !user.roles.includes("student");

  return (
    <>
      <PageHeader title={t("title")} />
      <ProgramTabs active="mine" />
      {assigned.length + licensed.length === 0 ? (
        <EmptyState
          className="mt-4"
          icon={<BookOpen />}
          title={isTeacher ? t("teacherEmptyTitle") : t("emptyTitle")}
          description={
            isTeacher ? t("teacherEmptyText") : user.accountKind === "student" ? t("emptyStudent") : t("emptyAdult")
          }
          action={
            <Button variant="secondary" asChild>
              <Link href={user.accountKind === "student" ? "/programs/discover" : "/licenses"}>
                {user.accountKind === "student" ? t("discover") : t("redeemLink")}
              </Link>
            </Button>
          }
        />
      ) : null}
      <ProgramSection title={t("assigned")} programs={assigned} />
      <ProgramSection title={t("ownLicense")} programs={licensed} />
      <ProgramSection title={t("moreAvailable")} programs={others} compact />
    </>
  );
}

async function ProgramSection({
  title,
  programs,
  compact,
}: {
  title: string;
  programs: ProgramSummary[];
  compact?: boolean;
}) {
  const t = await getTranslations("programs");
  if (programs.length === 0) return null;
  return (
    <section className="mt-6 flex flex-col gap-3">
      <SectionHeader title={title} />
      <ul className="grid gap-3 lg:grid-cols-2">
        {programs.map((p) => {
          const percent = p.mine && p.mine.total > 0 ? Math.round((p.mine.completed / p.mine.total) * 100) : 0;
          return (
            <li key={p.id}>
              <Link
                href={`/programs/${p.slug}`}
                className="block rounded-lg focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
              >
                <ProgramCard
                  title={p.title}
                  scene={p.scene}
                  audience={p.mine?.className ?? p.audienceLabel ?? t(`audience.${p.audience}`)}
                  progress={
                    p.mine && !compact ? { value: percent, label: t("progressLabel", { title: p.title }) } : undefined
                  }
                />
              </Link>
            </li>
          );
        })}
      </ul>
    </section>
  );
}
