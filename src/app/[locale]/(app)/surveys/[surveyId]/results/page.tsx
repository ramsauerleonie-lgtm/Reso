import { Suspense } from "react";
import { notFound } from "next/navigation";
import { getFormatter, getTranslations } from "next-intl/server";
import { Eye, Pencil, ShieldCheck } from "lucide-react";
import { z } from "zod";
import { Link } from "@/i18n/navigation";
import { PageSkeleton } from "@/components/layout/page-skeleton";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { PageHeader } from "@/features/app/components/page-header";
import { NoPermission } from "@/features/admin/components/no-permission";
import { BackLink } from "@/features/growth/components/back-link";
import { SurveyManagePanel } from "@/features/surveys/components/survey-manage";
import { SurveyExportButtons, SurveyResultsView } from "@/features/surveys/components/survey-results";
import { getManagedSurveys, getSurveyResults } from "@/features/surveys/queries";
import { appUser } from "@/lib/auth/session";

type Props = PageProps<"/[locale]/surveys/[surveyId]/results">;

export default async function SurveyResultsPage({ params, searchParams }: Props) {
  const t = await getTranslations("common");
  return (
    <Suspense fallback={<PageSkeleton label={t("loading")} />}>
      <Results params={params} searchParams={searchParams} />
    </Suspense>
  );
}

/** Auswertung (§32): anonym erst ab 5 Antworten, Freitext erst ab 10 – geprüft in der Datenbank. */
async function Results({ params, searchParams }: Props) {
  await appUser();
  const { surveyId } = await params;
  if (!z.uuid().safeParse(surveyId).success) notFound();
  const sp = await searchParams;
  const round = typeof sp.round === "string" && /^\d{4}-\d{2}-\d{2}$/.test(sp.round) ? sp.round : undefined;
  const managed = await getManagedSurveys();
  const meta = managed.find((s) => s.id === surveyId);
  if (!meta) return <NoPermission />;
  const results = await getSurveyResults(surveyId, round);
  if (!results) notFound();
  const t = await getTranslations("surveys");
  const format = await getFormatter();
  const roundLabel = (r: string) =>
    format.dateTime(new Date(`${r}T12:00:00Z`), {
      ...(meta.recurrence === "monthly" ? { month: "long", year: "numeric" } : { dateStyle: "medium" }),
      timeZone: "UTC",
    });
  return (
    <div className="mx-auto flex w-full max-w-3xl flex-col">
      <BackLink href="/surveys" label={t("back")} />
      <PageHeader
        title={meta.title}
        description={`${meta.isAnonymous ? t("anonymous") : t("named")} · ${t(`recurrences.${meta.recurrence}`)}`}
        action={
          <Badge tone={meta.status === "published" ? "success" : "outline"}>{t(`statuses.${meta.status}`)}</Badge>
        }
      />
      <div className="flex flex-col gap-6">
        <Card className="flex flex-col gap-4">
          <div className="flex flex-wrap gap-3">
            <Button variant="secondary" size="sm" asChild>
              <Link href={`/surveys/${surveyId}`}>
                <Eye aria-hidden />
                {t("manage.preview")}
              </Link>
            </Button>
            <Button variant="secondary" size="sm" asChild>
              <Link href={`/surveys/${surveyId}/edit`}>
                <Pencil aria-hidden />
                {t("manage.edit")}
              </Link>
            </Button>
          </div>
          <SurveyManagePanel surveyId={surveyId} status={meta.status} hasAnswers={meta.responsesTotal > 0} />
        </Card>

        <section aria-labelledby="results" className="flex flex-col gap-4">
          <div className="flex flex-wrap items-end justify-between gap-3">
            <div>
              <h2 id="results" className="text-h2">
                {t("results.title")}
              </h2>
              <p className="text-small text-body">
                {meta.recurrence !== "none" ? `${roundLabel(results.round)} · ` : ""}
                {t("responses", { count: results.responses })}
              </p>
            </div>
            <SurveyExportButtons results={results} filename="umfrage" />
          </div>
          {meta.recurrence !== "none" && results.rounds.length > 1 ? (
            <nav aria-label={t("results.rounds")} className="flex flex-wrap gap-2">
              {results.rounds.map((r) => (
                <Link
                  key={r}
                  href={`/surveys/${surveyId}/results?round=${r}`}
                  aria-current={r === results.round ? "page" : undefined}
                  className="inline-flex min-h-11 items-center rounded-full border border-border bg-surface px-3.5 text-small text-foreground aria-[current=page]:border-accent aria-[current=page]:bg-accent aria-[current=page]:text-accent-foreground"
                >
                  {roundLabel(r)}
                </Link>
              ))}
            </nav>
          ) : null}
          {meta.isAnonymous ? (
            <p className="flex items-start gap-2 text-small text-body">
              <ShieldCheck aria-hidden className="mt-0.5 size-4 shrink-0" />
              {t("results.privacyNote", { min: 5, minText: 10 })}
            </p>
          ) : null}
          <SurveyResultsView results={results} />
        </section>
      </div>
    </div>
  );
}
