import { Suspense } from "react";
import { Archive, ChevronRight, School, Search, Users } from "lucide-react";
import { getTranslations } from "next-intl/server";
import { Link } from "@/i18n/navigation";
import { PageSkeleton } from "@/components/layout/page-skeleton";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { EmptyState } from "@/components/ui/empty-state";
import { inputBase } from "@/components/ui/field";
import { IconTile } from "@/components/ui/icon-tile";
import { PageHeader } from "@/features/app/components/page-header";
import { CreateClassForm } from "@/features/classes/components/class-forms";
import { getMyClasses, getMyTeacherSchools, type ClassView } from "@/features/classes/queries";
import { appUser } from "@/lib/auth/session";
import { cn } from "@/lib/utils";

type Props = PageProps<"/[locale]/teach/classes">;

export default async function ClassesPage({ searchParams }: Props) {
  const t = await getTranslations("common");
  return (
    <Suspense fallback={<PageSkeleton label={t("loading")} />}>
      <Classes searchParams={searchParams} />
    </Suspense>
  );
}

async function Classes({ searchParams }: Pick<Props, "searchParams">) {
  const t = await getTranslations("teach");
  const user = await appUser();
  const params = await searchParams;
  const view: ClassView = params.view === "archived" ? "archived" : "active";
  const query = typeof params.q === "string" ? params.q.slice(0, 60) : "";
  const [schools, classes] = await Promise.all([getMyTeacherSchools(user.id), getMyClasses(user.id, { view, query })]);

  if (schools.length === 0) {
    return (
      <>
        <PageHeader title={t("classes.title")} />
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

  return (
    <>
      <PageHeader title={t("classes.title")} />
      <div className="grid gap-6 lg:grid-cols-[1fr_22rem] lg:items-start">
        <section aria-label={t("classes.title")} className="flex flex-col gap-4">
          <form role="search" className="flex flex-col gap-3 sm:flex-row" action="">
            <input type="hidden" name="view" value={view} />
            <div className="relative flex-1">
              <Search
                aria-hidden
                className="pointer-events-none absolute top-1/2 left-3.5 size-5 -translate-y-1/2 text-muted"
              />
              <label htmlFor="class-search" className="sr-only">
                {t("classes.search")}
              </label>
              <input
                id="class-search"
                type="search"
                name="q"
                defaultValue={query}
                placeholder={t("classes.search")}
                className={cn(inputBase, "h-11 pl-11")}
              />
            </div>
            <Button type="submit" variant="secondary" size="md">
              {t("classes.searchSubmit")}
            </Button>
          </form>
          <nav
            aria-label={t("classes.viewLabel")}
            className="grid grid-cols-2 gap-1 rounded-md bg-surface-muted p-1 sm:max-w-sm"
          >
            {(["active", "archived"] as const).map((v) => (
              <Link
                key={v}
                href={v === "active" ? "/teach/classes" : "/teach/classes?view=archived"}
                aria-current={v === view ? "page" : undefined}
                className={cn(
                  "inline-flex h-10 items-center justify-center rounded-[0.6rem] text-small font-medium text-foreground",
                  v === view && "bg-accent text-accent-foreground shadow-card",
                )}
              >
                {t(`classes.view.${v}`)}
              </Link>
            ))}
          </nav>
          {classes.length === 0 ? (
            <EmptyState
              icon={view === "archived" ? <Archive /> : <Users />}
              title={t(query ? "classes.noMatches" : view === "archived" ? "classes.noArchived" : "classes.emptyTitle")}
              description={query || view === "archived" ? undefined : t("classes.emptyText")}
            />
          ) : (
            <ul className="flex flex-col gap-3">
              {classes.map((c) => (
                <li key={c.id}>
                  <Link
                    href={`/teach/classes/${c.id}`}
                    className="flex items-center gap-4 rounded-lg border border-border bg-surface p-4 shadow-card transition-colors hover:border-accent"
                  >
                    <IconTile tone={c.archived ? "plain" : "sky"}>{c.archived ? <Archive /> : <Users />}</IconTile>
                    <span className="flex min-w-0 flex-1 flex-col gap-0.5">
                      <span className="text-base font-semibold text-foreground">{c.name}</span>
                      <span className="text-small text-body">
                        {[
                          c.schoolName,
                          c.schoolYear,
                          t("classes.members", { count: c.active }),
                          t("classes.productCount", { count: c.products }),
                        ]
                          .filter(Boolean)
                          .join(" · ")}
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
    </>
  );
}
