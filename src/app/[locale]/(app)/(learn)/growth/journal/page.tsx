import { Suspense } from "react";
import { getTranslations } from "next-intl/server";
import { BookHeart, Plus } from "lucide-react";
import { Link } from "@/i18n/navigation";
import { PageSkeleton } from "@/components/layout/page-skeleton";
import { Button } from "@/components/ui/button";
import { EmptyState } from "@/components/ui/empty-state";
import { PageHeader } from "@/features/app/components/page-header";
import { BackLink } from "@/features/growth/components/back-link";
import { JournalList } from "@/features/growth/components/journal-editor";
import { LinkTabs } from "@/features/growth/components/link-tabs";
import { getJournal } from "@/features/growth/queries";
import { JOURNAL_KINDS, type JournalKind } from "@/features/growth/schemas";
import { appUser } from "@/lib/auth/session";

type Props = PageProps<"/[locale]/growth/journal">;

export default async function JournalPage({ searchParams }: Props) {
  const t = await getTranslations("common");
  return (
    <Suspense fallback={<PageSkeleton label={t("loading")} />}>
      <Journal searchParams={searchParams} />
    </Suspense>
  );
}

/** „Mein Reflexionsbuch“ mit Erfolgsmomenten und Veränderungen. Nur für die Person selbst. */
async function Journal({ searchParams }: Pick<Props, "searchParams">) {
  await appUser();
  const sp = await searchParams;
  const kind = JOURNAL_KINDS.includes(sp.kind as JournalKind) ? (sp.kind as JournalKind) : undefined;
  const t = await getTranslations("growth.journal");
  const entries = await getJournal(kind);
  const newHref = `/growth/journal/new${kind ? `?kind=${kind}` : ""}`;
  return (
    <div className="flex flex-col gap-6">
      <div>
        <BackLink href="/growth" label={t("backToGrowth")} />
        <PageHeader
          title={t("title")}
          description={t("subtitle")}
          action={
            <Button variant="accent" size="sm" asChild>
              <Link href={newHref}>
                <Plus aria-hidden />
                {t("new")}
              </Link>
            </Button>
          }
        />
      </div>
      <LinkTabs
        label={t("filterLabel")}
        active={kind ?? "all"}
        tabs={[
          { key: "all", href: "/growth/journal", label: t("all") },
          ...JOURNAL_KINDS.map((k) => ({ key: k, href: `/growth/journal?kind=${k}`, label: t(`kindsShort.${k}`) })),
        ]}
      />
      {entries.length === 0 ? (
        <EmptyState
          icon={<BookHeart />}
          title={t("emptyTitle")}
          description={t("emptyText")}
          action={
            <Button variant="accent" asChild>
              <Link href={newHref}>{t("new")}</Link>
            </Button>
          }
        />
      ) : (
        <JournalList
          entries={entries.map((e) => ({
            id: e.id,
            kind: e.kind,
            title: e.title,
            body: e.body,
            createdAt: e.createdAt,
            unreadable: e.unreadable,
          }))}
        />
      )}
    </div>
  );
}
