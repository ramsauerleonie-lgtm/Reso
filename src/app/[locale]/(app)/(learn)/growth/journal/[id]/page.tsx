import { Suspense } from "react";
import { notFound } from "next/navigation";
import { getFormatter, getTranslations } from "next-intl/server";
import { Pencil } from "lucide-react";
import { z } from "zod";
import { Link } from "@/i18n/navigation";
import { PageSkeleton } from "@/components/layout/page-skeleton";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { PageHeader } from "@/features/app/components/page-header";
import { PlainText } from "@/features/programs/components/program-views";
import { BackLink } from "@/features/growth/components/back-link";
import { UnreadableNotice } from "@/features/growth/components/entry-view";
import { DeleteEntryButton, SharePanel } from "@/features/growth/components/share-panel";
import { getJournalEntry, getPrivacyOverview, getShareTargets } from "@/features/growth/queries";

type Props = PageProps<"/[locale]/growth/journal/[id]">;

export default async function JournalEntryPage({ params }: Props) {
  const t = await getTranslations("common");
  return (
    <Suspense fallback={<PageSkeleton label={t("loading")} />}>
      <JournalEntry params={params} />
    </Suspense>
  );
}

async function JournalEntry({ params }: Pick<Props, "params">) {
  const { id } = await params;
  if (!z.uuid().safeParse(id).success) notFound();
  const t = await getTranslations("growth.journal");
  const format = await getFormatter();
  const [entry, targets, privacy] = await Promise.all([getJournalEntry(id), getShareTargets(), getPrivacyOverview()]);
  if (!entry) notFound();
  return (
    <div className="mx-auto flex w-full max-w-2xl flex-col gap-6">
      <div>
        <BackLink href="/growth/journal" label={t("backToJournal")} />
        <PageHeader
          title={entry.title || t(`kinds.${entry.kind}`)}
          description={format.dateTime(new Date(entry.createdAt), { dateStyle: "long", timeStyle: "short" })}
        />
        <Badge tone="info">{t(`kinds.${entry.kind}`)}</Badge>
      </div>
      {entry.unreadable ? <UnreadableNotice /> : null}
      {entry.body ? (
        <Card>
          <PlainText text={entry.body} />
        </Card>
      ) : null}
      <SharePanel
        type="journal"
        entryId={entry.id}
        shares={entry.shares}
        targets={targets}
        sharingMode={privacy?.sharingMode ?? "ask_each_time"}
      />
      <div className="flex flex-col gap-3 sm:flex-row">
        <Button variant="accent" asChild>
          <Link href={`/growth/journal/${entry.id}/edit`}>
            <Pencil aria-hidden />
            {t("edit")}
          </Link>
        </Button>
        <DeleteEntryButton type="journal" id={entry.id} redirectTo="/growth/journal" />
      </div>
      <p className="text-small text-muted">{t("privacyNote")}</p>
    </div>
  );
}
