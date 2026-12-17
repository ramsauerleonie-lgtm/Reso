import { Suspense } from "react";
import { notFound } from "next/navigation";
import { getFormatter, getTranslations } from "next-intl/server";
import { z } from "zod";
import { PageSkeleton } from "@/components/layout/page-skeleton";
import { Badge } from "@/components/ui/badge";
import { Card } from "@/components/ui/card";
import { PageHeader } from "@/features/app/components/page-header";
import { BackLink } from "@/features/growth/components/back-link";
import { PlainText } from "@/features/projects/components/project-ui";
import { PresentationView, ResultActions, VisibilityBadge } from "@/features/projects/components/results";
import { getResult } from "@/features/projects/queries";

type Props = PageProps<"/[locale]/projects/results/[resultId]">;

export default async function ResultPage({ params }: Props) {
  const t = await getTranslations("common");
  return (
    <Suspense fallback={<PageSkeleton label={t("loading")} />}>
      <Result params={params} />
    </Suspense>
  );
}

/** Ergebnis/Präsentation – für Mitglieder; nach Freigabe auch für Klasse/Schule (ohne Personennamen). */
async function Result({ params }: Pick<Props, "params">) {
  const { resultId } = await params;
  if (!z.guid().safeParse(resultId).success) notFound();
  const t = await getTranslations("projects");
  const format = await getFormatter();
  const result = await getResult(resultId);
  if (!result) notFound();
  return (
    <div className="mx-auto flex w-full max-w-3xl flex-col gap-6">
      <div>
        <BackLink
          href={result.isMember ? `/projects/${result.projectId}?tab=results` : "/projects"}
          label={result.isMember ? t("backToProject", { title: result.projectTitle }) : t("backToProjects")}
        />
        <PageHeader
          title={result.title}
          description={[result.projectTitle, result.teamName].filter(Boolean).join(" · ")}
        />
        <div className="-mt-3 flex flex-wrap items-center gap-2">
          <Badge tone="outline">{t(`results.kinds.${result.kind}`)}</Badge>
          <VisibilityBadge visibility={result.visibility} />
          <span className="text-caption text-muted">
            {t("results.updated", { date: format.dateTime(new Date(result.updatedAt), { dateStyle: "medium" }) })}
          </span>
        </div>
      </div>
      {result.summary ? (
        <Card>
          <PlainText text={result.summary} />
        </Card>
      ) : null}
      {result.kind === "presentation" ? (
        <PresentationView title={result.title} sections={result.sections} />
      ) : result.sections.length ? (
        <div className="flex flex-col gap-4">
          {result.sections.map((s, i) => (
            <section key={i} className="flex flex-col gap-2">
              <h2 className="text-h2">{s.heading}</h2>
              {s.body ? <PlainText text={s.body} /> : null}
            </section>
          ))}
        </div>
      ) : (
        <p className="text-small text-muted">{t("results.noSections")}</p>
      )}
      {result.isMember ? <ResultActions result={result} canDelete={result.isLead} /> : null}
    </div>
  );
}
