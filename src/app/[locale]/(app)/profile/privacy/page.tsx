import { Suspense } from "react";
import { PageSkeleton } from "@/components/layout/page-skeleton";
import { getTranslations } from "next-intl/server";
import { ShieldCheck } from "lucide-react";
import { Card } from "@/components/ui/card";
import { EmptyState } from "@/components/ui/empty-state";
import { PageHeader } from "@/features/app/components/page-header";
import { BackLink } from "@/features/growth/components/back-link";
import { ShareList, SharingModeForm } from "@/features/growth/components/privacy-settings";
import { getMyShares, getPrivacyOverview } from "@/features/growth/queries";
import { BlockedList } from "@/features/community/components/lists";
import { getBlocks } from "@/features/community/queries";
import { ParentTransparency } from "@/features/family/components/parent-transparency";
import { getMyParentViewers } from "@/features/family/queries";
import { appUser } from "@/lib/auth/session";

/** „Datenschutz & Freigaben“ (Tafel 10 #3): Voreinstellung, Zählung, Freigaben und Zugriffsverlauf. */
export default async function PrivacyPage() {
  const t = await getTranslations("common");
  return (
    <Suspense fallback={<PageSkeleton label={t("loading")} />}>
      <PrivacyContent />
    </Suspense>
  );
}

async function PrivacyContent() {
  const t = await getTranslations("growth.privacy");
  const user = await appUser();
  const isStudent = user.accountKind === "student";
  const [overview, shares, blocks, viewers] = await Promise.all([
    getPrivacyOverview(),
    getMyShares(),
    getBlocks(),
    isStudent ? getMyParentViewers() : Promise.resolve([]),
  ]);
  if (!overview) {
    return <EmptyState icon={<ShieldCheck />} title={t("errorTitle")} description={t("errorText")} />;
  }
  const privateCount = overview.checkins + overview.journal - overview.shared;
  const tiles = [
    { value: overview.shared, label: t("sharedCount") },
    { value: Math.max(0, privateCount), label: t("privateCount") },
    { value: overview.views, label: t("viewsCount") },
  ];
  return (
    <div className="flex flex-col gap-6">
      <div>
        <BackLink href="/profile" label={t("backToProfile")} />
        <PageHeader title={t("title")} description={t("subtitle")} />
      </div>
      <dl className="grid grid-cols-3 gap-3">
        {tiles.map((tile) => (
          <Card key={tile.label} className="flex flex-col items-center gap-1 text-center">
            <dd className="text-h2 tabular">{tile.value}</dd>
            <dt className="text-caption text-body">{tile.label}</dt>
          </Card>
        ))}
      </dl>
      <SharingModeForm mode={overview.sharingMode} />
      <section className="flex flex-col gap-3" aria-labelledby="shares-title">
        <h2 id="shares-title" className="text-h3">
          {t("sharesTitle")}
        </h2>
        <ShareList shares={shares} />
      </section>
      {isStudent ? <ParentTransparency viewers={viewers} /> : null}
      <section className="flex flex-col gap-3" aria-labelledby="blocks-title">
        <h2 id="blocks-title" className="text-h3">
          {t("blocksTitle")}
        </h2>
        <p className="text-small text-body">{t("blocksText")}</p>
        <BlockedList blocks={blocks} />
      </section>
      <Card className="flex flex-col gap-2">
        <h2 className="text-h3">{t("rulesTitle")}</h2>
        <ul className="list-disc pl-5 text-small text-body">
          <li>{t("rule1")}</li>
          <li>{t("rule2")}</li>
          <li>{t("rule3")}</li>
          <li>{t("rule4")}</li>
        </ul>
      </Card>
    </div>
  );
}
