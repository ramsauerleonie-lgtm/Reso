import { ChevronRight, School, Users } from "lucide-react";
import { getTranslations } from "next-intl/server";
import { Link } from "@/i18n/navigation";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { EmptyState } from "@/components/ui/empty-state";
import { IconTile } from "@/components/ui/icon-tile";
import { PageHeader } from "@/features/app/components/page-header";
import { CreateClassForm } from "@/features/classes/components/class-forms";
import { getMyClasses, getMyTeacherSchools } from "@/features/classes/queries";
import { appUser } from "@/lib/auth/session";

export default async function ClassesPage() {
  const t = await getTranslations("teach");
  const user = await appUser();
  const [schools, classes] = await Promise.all([getMyTeacherSchools(user.id), getMyClasses(user.id)]);
  return (
    <>
      <PageHeader title={t("classes.title")} />
      {schools.length === 0 ? (
        <EmptyState
          icon={<School />}
          title={t("noSchoolTitle")}
          description={t("noSchoolText")}
          action={
            <Button asChild variant="accent" size="md">
              <Link href="/activate">{t("noSchoolAction")}</Link>
            </Button>
          }
        />
      ) : (
        <div className="grid gap-6 lg:grid-cols-[1fr_22rem] lg:items-start">
          <section aria-label={t("classes.title")}>
            {classes.length === 0 ? (
              <EmptyState icon={<Users />} title={t("classes.emptyTitle")} description={t("classes.emptyText")} />
            ) : (
              <ul className="flex flex-col gap-3">
                {classes.map((c) => (
                  <li key={c.id}>
                    <Link
                      href={`/teach/classes/${c.id}`}
                      className="flex items-center gap-4 rounded-lg border border-border bg-surface p-4 shadow-card transition-colors hover:border-accent"
                    >
                      <IconTile tone="sky">
                        <Users />
                      </IconTile>
                      <span className="flex min-w-0 flex-1 flex-col gap-0.5">
                        <span className="text-base font-semibold text-foreground">{c.name}</span>
                        <span className="text-small text-body">
                          {[c.schoolName, c.schoolYear, t("classes.members", { count: c.active })].filter(Boolean).join(" · ")}
                        </span>
                      </span>
                      {c.pending > 0 ? <Badge tone="next">{t("classes.pending", { count: c.pending })}</Badge> : null}
                      <ChevronRight aria-hidden className="size-5 shrink-0 text-foreground" />
                      <span className="sr-only">{t("classes.open")}</span>
                    </Link>
                  </li>
                ))}
              </ul>
            )}
          </section>
          <CreateClassForm schools={schools} />
        </div>
      )}
    </>
  );
}
