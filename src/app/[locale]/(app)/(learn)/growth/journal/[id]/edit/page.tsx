import { Suspense } from "react";
import { notFound } from "next/navigation";
import { getTranslations } from "next-intl/server";
import { z } from "zod";
import { PageSkeleton } from "@/components/layout/page-skeleton";
import { PageHeader } from "@/features/app/components/page-header";
import { BackLink } from "@/features/growth/components/back-link";
import { JournalEditor } from "@/features/growth/components/journal-editor";
import { getJournalEntry, privateContentReady } from "@/features/growth/queries";

type Props = PageProps<"/[locale]/growth/journal/[id]/edit">;

export default async function EditJournalPage({ params }: Props) {
  const t = await getTranslations("common");
  return (
    <Suspense fallback={<PageSkeleton label={t("loading")} />}>
      <EditJournal params={params} />
    </Suspense>
  );
}

async function EditJournal({ params }: Pick<Props, "params">) {
  const { id } = await params;
  if (!z.uuid().safeParse(id).success) notFound();
  const t = await getTranslations("growth.journal");
  const entry = await getJournalEntry(id);
  if (!entry || entry.unreadable) notFound();
  return (
    <div className="mx-auto w-full max-w-2xl">
      <BackLink href={`/growth/journal/${id}`} label={t("backToEntry")} />
      <PageHeader title={t("editTitle")} />
      <JournalEditor
        id={id}
        initial={{ kind: entry.kind, title: entry.title ?? "", body: entry.body ?? "" }}
        textEnabled={privateContentReady()}
      />
    </div>
  );
}
