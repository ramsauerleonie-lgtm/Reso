import { Suspense } from "react";
import { getLocale, getTranslations } from "next-intl/server";
import { Bookmark } from "lucide-react";
import { Link } from "@/i18n/navigation";
import { PageSkeleton } from "@/components/layout/page-skeleton";
import { EmptyState } from "@/components/ui/empty-state";
import { ListGroup, ListRowContent } from "@/components/ui/list-row";
import { RoleGate } from "@/features/app/components/role-gate";
import { PageHeader } from "@/features/app/components/page-header";
import { appUser } from "@/lib/auth/session";
import { getSavedEntries, type SavedEntry } from "@/features/programs/queries";

/** Gespeicherte Inhalte (Tafel 08 #3): Programme, Module, Inhalte. */
export default async function SavedPage() {
  const t = await getTranslations("common");
  return (
    <Suspense fallback={<PageSkeleton label={t("loading")} />}>
      <RoleGate allowed={["student", "private", "teacher"]}>
        <Saved />
      </RoleGate>
    </Suspense>
  );
}

async function Saved() {
  const t = await getTranslations("programs");
  await appUser();
  const entries = await getSavedEntries(await getLocale());
  const groups: SavedEntry["type"][] = ["content", "module", "program"];
  return (
    <>
      <PageHeader title={t("savedTitle")} description={t("savedText")} />
      {entries.length === 0 ? (
        <EmptyState icon={<Bookmark />} title={t("savedEmptyTitle")} description={t("savedEmptyText")} />
      ) : (
        <div className="flex flex-col gap-6">
          {groups.map((type) => {
            const list = entries.filter((e) => e.type === type);
            if (list.length === 0) return null;
            return (
              <section key={type} className="flex flex-col gap-2">
                <h2 className="text-h3">{t(`savedGroup.${type}`)}</h2>
                <ListGroup>
                  {list.map((e) => (
                    <li key={e.id}>
                      <Link href={e.href}>
                        <ListRowContent
                          title={e.title || t("module.placeholderTitle")}
                          subtitle={e.subtitle || undefined}
                        />
                      </Link>
                    </li>
                  ))}
                </ListGroup>
              </section>
            );
          })}
        </div>
      )}
    </>
  );
}
