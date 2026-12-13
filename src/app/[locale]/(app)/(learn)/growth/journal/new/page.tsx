import { Suspense } from "react";
import { getTranslations } from "next-intl/server";
import { PageSkeleton } from "@/components/layout/page-skeleton";
import { PageHeader } from "@/features/app/components/page-header";
import { BackLink } from "@/features/growth/components/back-link";
import { JournalEditor } from "@/features/growth/components/journal-editor";
import { privateContentReady } from "@/features/growth/queries";
import { JOURNAL_KINDS, type JournalKind } from "@/features/growth/schemas";
import { appUser } from "@/lib/auth/session";

type Props = PageProps<"/[locale]/growth/journal/new">;

export default async function NewJournalPage({ searchParams }: Props) {
  const t = await getTranslations("common");
  return (
    <Suspense fallback={<PageSkeleton label={t("loading")} />}>
      <NewJournal searchParams={searchParams} />
    </Suspense>
  );
}

async function NewJournal({ searchParams }: Pick<Props, "searchParams">) {
  await appUser();
  const sp = await searchParams;
  const kind = JOURNAL_KINDS.includes(sp.kind as JournalKind) ? (sp.kind as JournalKind) : "reflection";
  const t = await getTranslations("growth.journal");
  return (
    <div className="mx-auto w-full max-w-2xl">
      <BackLink href="/growth/journal" label={t("backToJournal")} />
      <PageHeader title={t("newTitle")} />
      <JournalEditor initial={{ kind, title: "", body: "" }} textEnabled={privateContentReady()} />
    </div>
  );
}
