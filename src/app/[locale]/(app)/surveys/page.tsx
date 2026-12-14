import { Suspense } from "react";
import { getFormatter, getTranslations } from "next-intl/server";
import { BarChart3, ClipboardList, Plus } from "lucide-react";
import { Link } from "@/i18n/navigation";
import { PageSkeleton } from "@/components/layout/page-skeleton";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { EmptyState } from "@/components/ui/empty-state";
import { PageHeader } from "@/features/app/components/page-header";
import { canOrganize, getOrganizerScopes } from "@/features/events/organizer";
import { getManagedSurveys, getMySurveys } from "@/features/surveys/queries";
import { appUser } from "@/lib/auth/session";

export default async function SurveysPage() {
  const t = await getTranslations("common");
  return (
    <Suspense fallback={<PageSkeleton label={t("loading")} />}>
      <Surveys />
    </Suspense>
  );
}

/** Umfragen (§32): offene Umfragen für mich; darunter, was ich verwalte. */
async function Surveys() {
  await appUser();
  const t = await getTranslations("surveys");
  const format = await getFormatter();
  const [mine, managed, scopes] = await Promise.all([
    getMySurveys(),
    getManagedSurveys(),
    getOrganizerScopes("surveys"),
  ]);
  const organizer = canOrganize(scopes);
  const open = mine.filter((s) => !s.answered);
  const answered = mine.filter((s) => s.answered);
  return (
    <div className="mx-auto flex w-full max-w-3xl flex-col gap-8">
      <PageHeader
        title={t("title")}
        description={t("subtitle")}
        action={
          organizer ? (
            <Button variant="primary" size="sm" asChild>
              <Link href="/surveys/new">
                <Plus aria-hidden />
                {t("new")}
              </Link>
            </Button>
          ) : undefined
        }
      />
      <section aria-labelledby="open-surveys" className="flex flex-col gap-3">
        <h2 id="open-surveys" className="text-h3">
          {t("openTitle")}
        </h2>
        {open.length === 0 ? (
          <EmptyState icon={<ClipboardList />} title={t("emptyTitle")} description={t("emptyText")} />
        ) : (
          <ul className="flex flex-col gap-2">
            {open.map((s) => (
              <li key={s.id}>
                <Link
                  href={`/surveys/${s.id}`}
                  className="flex flex-col gap-1 rounded-lg border border-border bg-surface p-4 hover:border-border-strong focus-visible:outline-2 focus-visible:outline-ring"
                >
                  <span className="font-medium text-foreground">{s.title}</span>
                  <span className="flex flex-wrap gap-x-3 text-caption text-muted">
                    <span>{t("questionCount", { count: s.questionCount })}</span>
                    <span>{s.isAnonymous ? t("anonymous") : t("named")}</span>
                    {s.closesAt ? (
                      <span>
                        {t("until", { date: format.dateTime(new Date(s.closesAt), { dateStyle: "medium" }) })}
                      </span>
                    ) : null}
                  </span>
                </Link>
              </li>
            ))}
          </ul>
        )}
        {answered.length ? (
          <p className="text-small text-body">{t("answeredCount", { count: answered.length })}</p>
        ) : null}
      </section>

      {organizer || managed.length ? (
        <section aria-labelledby="managed-surveys" className="flex flex-col gap-3">
          <h2 id="managed-surveys" className="text-h3">
            {t("managedTitle")}
          </h2>
          {managed.length === 0 ? (
            <p className="text-small text-body">{t("managedEmpty")}</p>
          ) : (
            <ul className="flex flex-col gap-2">
              {managed.map((s) => (
                <li key={s.id}>
                  <Link
                    href={`/surveys/${s.id}/results`}
                    className="flex items-center gap-4 rounded-lg border border-border bg-surface p-4 hover:border-border-strong focus-visible:outline-2 focus-visible:outline-ring"
                  >
                    <BarChart3 aria-hidden className="size-5 shrink-0 text-foreground" />
                    <span className="flex min-w-0 flex-1 flex-col gap-1">
                      <span className="font-medium text-foreground">{s.title}</span>
                      <span className="flex flex-wrap gap-x-3 text-caption text-muted">
                        <span>
                          {s.scope === "global"
                            ? t("scopeGlobal")
                            : s.scope === "school"
                              ? s.schoolName
                              : `${s.className} · ${s.schoolName}`}
                        </span>
                        <span>{t(`recurrences.${s.recurrence}`)}</span>
                        <span>{t("responses", { count: s.responsesCurrent })}</span>
                      </span>
                    </span>
                    <Badge tone={s.status === "published" ? "success" : "outline"}>{t(`statuses.${s.status}`)}</Badge>
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </section>
      ) : null}
    </div>
  );
}
