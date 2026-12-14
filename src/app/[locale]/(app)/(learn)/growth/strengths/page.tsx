import { Suspense } from "react";
import { PageSkeleton } from "@/components/layout/page-skeleton";
import { getTranslations } from "next-intl/server";
import { PageHeader } from "@/features/app/components/page-header";
import { BackLink } from "@/features/growth/components/back-link";
import { TraitEditor } from "@/features/growth/components/goals-board";
import { getTraits } from "@/features/growth/queries";
import { appUser } from "@/lib/auth/session";

/** „Meine Stärken“ und „Meine Interessen“ – eigene Worte, keine vorgegebenen Listen. */
export default async function StrengthsPage() {
  const t = await getTranslations("common");
  return (
    <Suspense fallback={<PageSkeleton label={t("loading")} />}>
      <StrengthsContent />
    </Suspense>
  );
}

async function StrengthsContent() {
  const t = await getTranslations("growth.traits");
  await appUser();
  const traits = await getTraits();
  return (
    <div className="flex flex-col gap-6">
      <div>
        <BackLink href="/growth" label={t("backToGrowth")} />
        <PageHeader title={t("title")} description={t("subtitle")} />
      </div>
      <div className="grid gap-6 lg:grid-cols-2 lg:items-start">
        <TraitEditor kind="strength" items={traits.filter((x) => x.kind === "strength")} />
        <TraitEditor kind="interest" items={traits.filter((x) => x.kind === "interest")} />
      </div>
    </div>
  );
}
