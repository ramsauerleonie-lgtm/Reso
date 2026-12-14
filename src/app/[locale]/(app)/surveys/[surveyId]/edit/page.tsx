import { Suspense } from "react";
import { notFound } from "next/navigation";
import { getTranslations } from "next-intl/server";
import { z } from "zod";
import { PageSkeleton } from "@/components/layout/page-skeleton";
import { PageHeader } from "@/features/app/components/page-header";
import { NoPermission } from "@/features/admin/components/no-permission";
import { getOrganizerScopes } from "@/features/events/organizer";
import { BackLink } from "@/features/growth/components/back-link";
import { SurveyBuilder } from "@/features/surveys/components/survey-builder";
import { getManagedSurveys, getSurveyForm } from "@/features/surveys/queries";
import { appUser } from "@/lib/auth/session";

type Props = PageProps<"/[locale]/surveys/[surveyId]/edit">;

export default async function EditSurveyPage({ params }: Props) {
  const t = await getTranslations("common");
  return (
    <Suspense fallback={<PageSkeleton label={t("loading")} />}>
      <EditSurvey params={params} />
    </Suspense>
  );
}

async function EditSurvey({ params }: Pick<Props, "params">) {
  await appUser();
  const { surveyId } = await params;
  if (!z.uuid().safeParse(surveyId).success) notFound();
  const [form, managed, scopes] = await Promise.all([
    getSurveyForm(surveyId),
    getManagedSurveys(),
    getOrganizerScopes("surveys"),
  ]);
  if (!form) notFound();
  const meta = managed.find((s) => s.id === surveyId);
  if (!form.can_manage || !meta) return <NoPermission />;
  const t = await getTranslations("surveys");
  return (
    <div className="mx-auto flex w-full max-w-2xl flex-col">
      <BackLink href={`/surveys/${surveyId}/results`} label={t("back")} />
      <PageHeader title={t("builder.editTitle")} />
      <SurveyBuilder
        options={scopes}
        initial={{
          id: surveyId,
          scope: { scope: meta.scope, schoolId: null, classId: null, audience: meta.audience },
          anonymous: meta.isAnonymous,
          title: form.title,
          description: form.description ?? "",
          opensAt: meta.opensAt,
          closesAt: meta.closesAt,
          recurrence: meta.recurrence,
          hasAnswers: meta.responsesTotal > 0,
          questions: form.questions.map((q) => ({
            kind: q.kind,
            prompt: q.prompt,
            options: q.options,
            scale_min: q.scale_min,
            scale_max: q.scale_max,
            min_label: q.min_label ?? "",
            max_label: q.max_label ?? "",
            required: q.required,
          })),
        }}
      />
    </div>
  );
}
