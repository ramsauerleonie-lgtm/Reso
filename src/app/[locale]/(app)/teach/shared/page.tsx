import { Suspense } from "react";
import { PageSkeleton } from "@/components/layout/page-skeleton";
import { getTranslations } from "next-intl/server";
import { Inbox } from "lucide-react";
import { EmptyState } from "@/components/ui/empty-state";
import { PageHeader } from "@/features/app/components/page-header";
import { SharedEntryCard } from "@/features/growth/components/shared-viewer";
import { getSharedWithMe } from "@/features/growth/queries";
import { appUser } from "@/lib/auth/session";

/**
 * Mit mir geteilte Einträge: nur einzelne, ausdrücklich geteilte Check-ins oder
 * Reflexionen. Keine Übersichten, keine Auswertung über Schüler:innen hinweg.
 */
export default async function SharedPage() {
  const t = await getTranslations("common");
  return (
    <Suspense fallback={<PageSkeleton label={t("loading")} />}>
      <SharedContent />
    </Suspense>
  );
}

async function SharedContent() {
  const t = await getTranslations("growth.teacher");
  await appUser();
  const rows = await getSharedWithMe();
  return (
    <div className="flex flex-col gap-6">
      <PageHeader title={t("title")} description={t("subtitle")} />
      {rows.length === 0 ? (
        <EmptyState icon={<Inbox />} title={t("emptyTitle")} description={t("emptyText")} />
      ) : (
        <div className="flex flex-col gap-4">
          {rows.map((row) => (
            <SharedEntryCard key={row.shareId} row={row} />
          ))}
        </div>
      )}
      <p className="text-small text-muted">{t("note")}</p>
    </div>
  );
}
