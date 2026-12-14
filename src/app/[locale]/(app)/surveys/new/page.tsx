import { Suspense } from "react";
import { getTranslations } from "next-intl/server";
import { PageSkeleton } from "@/components/layout/page-skeleton";
import { PageHeader } from "@/features/app/components/page-header";
import { NoPermission } from "@/features/admin/components/no-permission";
import { canOrganize, getOrganizerScopes } from "@/features/events/organizer";
import { BackLink } from "@/features/growth/components/back-link";
import { SurveyBuilder } from "@/features/surveys/components/survey-builder";
import { appUser } from "@/lib/auth/session";

export default async function NewSurveyPage() {
  const t = await getTranslations("common");
  return (
    <Suspense fallback={<PageSkeleton label={t("loading")} />}>
      <NewSurvey />
    </Suspense>
  );
}

async function NewSurvey() {
  await appUser();
  const t = await getTranslations("surveys");
  const scopes = await getOrganizerScopes("surveys");
  if (!canOrganize(scopes)) return <NoPermission />;
  return (
    <div className="mx-auto flex w-full max-w-2xl flex-col">
      <BackLink href="/surveys" label={t("back")} />
      <PageHeader title={t("builder.newTitle")} description={t("builder.newText")} />
      <SurveyBuilder initial={null} options={scopes} />
    </div>
  );
}
