import { Suspense } from "react";
import { getTranslations } from "next-intl/server";
import { Bot } from "lucide-react";
import { PageSkeleton } from "@/components/layout/page-skeleton";
import { EmptyState } from "@/components/ui/empty-state";
import { PageHeader } from "@/features/app/components/page-header";
import { AssistantChat } from "@/features/assistant/components/assistant-chat";
import { getAssistantAvailable } from "@/features/assistant/queries";
import { appUser } from "@/lib/auth/session";

export default async function AssistantPage() {
  const t = await getTranslations("common");
  return (
    <Suspense fallback={<PageSkeleton label={t("loading")} />}>
      <Assistant />
    </Suspense>
  );
}

/** Optionaler KI-Assistent – nur wenn Verwaltung und Server ihn freigeschaltet haben, nur für Erwachsene. */
async function Assistant() {
  await appUser();
  const t = await getTranslations("assistant");
  const available = await getAssistantAvailable();
  return (
    <div className="mx-auto flex w-full max-w-2xl flex-col gap-6">
      <PageHeader title={t("title")} description={t("subtitle")} />
      {available ? <AssistantChat /> : <EmptyState icon={<Bot />} title={t("offTitle")} description={t("offText")} />}
    </div>
  );
}
