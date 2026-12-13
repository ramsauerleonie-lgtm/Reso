import { Suspense } from "react";
import { notFound } from "next/navigation";
import { getFormatter, getTranslations } from "next-intl/server";
import { Pencil } from "lucide-react";
import { z } from "zod";
import { Link } from "@/i18n/navigation";
import { PageSkeleton } from "@/components/layout/page-skeleton";
import { Button } from "@/components/ui/button";
import { PageHeader } from "@/features/app/components/page-header";
import { BackLink } from "@/features/growth/components/back-link";
import { CheckinTexts, CheckinValues, TopicBadges } from "@/features/growth/components/entry-view";
import { DeleteEntryButton, SharePanel } from "@/features/growth/components/share-panel";
import { getCheckin, getPrivacyOverview, getShareTargets } from "@/features/growth/queries";

type Props = PageProps<"/[locale]/progress/entries/[id]">;

export default async function EntryPage({ params }: Props) {
  const t = await getTranslations("common");
  return (
    <Suspense fallback={<PageSkeleton label={t("loading")} />}>
      <Entry params={params} />
    </Suspense>
  );
}

/** Eintragsdetails (Tafel 08 #3): Werte, Reflexion, Sichtbarkeit, Bearbeiten, Freigabe ändern. */
async function Entry({ params }: Pick<Props, "params">) {
  const { id } = await params;
  if (!z.uuid().safeParse(id).success) notFound();
  const t = await getTranslations("growth.entry");
  const format = await getFormatter();
  const [entry, targets, privacy] = await Promise.all([getCheckin(id), getShareTargets(), getPrivacyOverview()]);
  if (!entry) notFound();
  const date = new Date(entry.createdAt);
  return (
    <div className="mx-auto flex w-full max-w-2xl flex-col gap-6">
      <div>
        <BackLink href="/progress/calendar" label={t("backToCalendar")} />
        <PageHeader
          title={format.dateTime(date, { day: "numeric", month: "long", year: "numeric" })}
          description={t("checkinAt", { time: format.dateTime(date, { timeStyle: "short" }) })}
        />
      </div>
      <section className="flex flex-col gap-3">
        <h2 className="text-h3">{t("valuesTitle")}</h2>
        <CheckinValues values={entry.values} />
        <TopicBadges topics={entry.topics} />
      </section>
      {entry.note || entry.reflection || entry.unreadable ? (
        <section className="flex flex-col gap-3">
          <h2 className="text-h3">{t("reflectionTitle")}</h2>
          <CheckinTexts note={entry.note} reflection={entry.reflection} unreadable={entry.unreadable} />
        </section>
      ) : null}
      <SharePanel
        type="checkin"
        entryId={entry.id}
        shares={entry.shares}
        targets={targets}
        sharingMode={privacy?.sharingMode ?? "ask_each_time"}
      />
      <div className="flex flex-col gap-3 sm:flex-row">
        <Button variant="accent" asChild>
          <Link href={`/progress/entries/${entry.id}/edit`}>
            <Pencil aria-hidden />
            {t("edit")}
          </Link>
        </Button>
        <DeleteEntryButton type="checkin" id={entry.id} redirectTo="/progress/calendar" />
      </div>
      <p className="text-small text-muted">{t("privacyNote")}</p>
    </div>
  );
}
