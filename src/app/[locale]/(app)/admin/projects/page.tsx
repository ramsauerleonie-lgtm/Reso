import { Suspense } from "react";
import { getTranslations } from "next-intl/server";
import { Handshake } from "lucide-react";
import { PageSkeleton } from "@/components/layout/page-skeleton";
import { EmptyState } from "@/components/ui/empty-state";
import { PageHeader } from "@/features/app/components/page-header";
import { BackLink } from "@/features/growth/components/back-link";
import { PartnershipCard } from "@/features/projects/components/ideas";
import { getPartnerLeadCandidates, getPendingPartnerships } from "@/features/projects/queries";
import { appUser } from "@/lib/auth/session";

export default async function AdminProjectsPage() {
  const t = await getTranslations("common");
  return (
    <Suspense fallback={<PageSkeleton label={t("loading")} />}>
      <AdminProjects />
    </Suspense>
  );
}

/** Schulübergreifende Projekte: Zustimmung je Schule durch die Schuladministration. */
async function AdminProjects() {
  await appUser();
  const t = await getTranslations("projects.partnerAdmin");
  const items = await getPendingPartnerships();
  const leads = await Promise.all(
    items.map(async (i) => [i.id + i.side, i.side === "partner" ? await getPartnerLeadCandidates(i.id) : []] as const),
  );
  const leadMap = Object.fromEntries(leads);
  return (
    <div className="mx-auto flex w-full max-w-3xl flex-col gap-6">
      <div>
        <BackLink href="/admin" label={t("backToAdmin")} />
        <PageHeader title={t("title")} description={t("subtitle")} />
      </div>
      {items.length === 0 ? (
        <EmptyState icon={<Handshake />} title={t("emptyTitle")} description={t("emptyText")} />
      ) : (
        <ul className="flex flex-col gap-3">
          {items.map((i) => (
            <PartnershipCard key={i.id + i.side} item={i} leads={leadMap[i.id + i.side] ?? []} />
          ))}
        </ul>
      )}
    </div>
  );
}
