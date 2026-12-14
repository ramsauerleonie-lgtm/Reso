import { Suspense } from "react";
import { notFound } from "next/navigation";
import { getFormatter, getTranslations } from "next-intl/server";
import { CheckCircle2 } from "lucide-react";
import { z } from "zod";
import { PageSkeleton } from "@/components/layout/page-skeleton";
import { Card } from "@/components/ui/card";
import { PageHeader } from "@/features/app/components/page-header";
import { BackLink } from "@/features/growth/components/back-link";
import { SurveyResponse } from "@/features/surveys/components/survey-response";
import { getSurveyForm } from "@/features/surveys/queries";
import { appUser } from "@/lib/auth/session";

type Props = PageProps<"/[locale]/surveys/[surveyId]">;

export default async function SurveyPage({ params }: Props) {
  const t = await getTranslations("common");
  return (
    <Suspense fallback={<PageSkeleton label={t("loading")} />}>
      <Survey params={params} />
    </Suspense>
  );
}

async function Survey({ params }: Pick<Props, "params">) {
  await appUser();
  const { surveyId } = await params;
  if (!z.uuid().safeParse(surveyId).success) notFound();
  const survey = await getSurveyForm(surveyId);
  if (!survey) notFound();
  const t = await getTranslations("surveys");
  const format = await getFormatter();
  const preview = survey.can_manage && !survey.is_open;
  return (
    <div className="mx-auto flex w-full max-w-2xl flex-col">
      <BackLink href={survey.can_manage ? `/surveys/${survey.id}/results` : "/surveys"} label={t("back")} />
      <PageHeader
        title={survey.title}
        description={
          survey.closes_at
            ? t("until", { date: format.dateTime(new Date(survey.closes_at), { dateStyle: "medium" }) })
            : undefined
        }
      />
      {survey.description ? <p className="mb-6 whitespace-pre-line text-body">{survey.description}</p> : null}
      {survey.answered ? (
        <Card className="flex items-start gap-3">
          <CheckCircle2 aria-hidden className="size-6 shrink-0 text-success" />
          <p className="text-body">
            {survey.recurrence === "none" ? t("respond.alreadyAnswered") : t("respond.alreadyAnsweredRound")}
          </p>
        </Card>
      ) : !survey.is_open && !preview ? (
        <Card muted>
          <p className="text-body">{t("respond.notOpen")}</p>
        </Card>
      ) : (
        <SurveyResponse
          surveyId={survey.id}
          questions={survey.questions}
          anonymous={survey.is_anonymous}
          preview={preview}
        />
      )}
    </div>
  );
}
