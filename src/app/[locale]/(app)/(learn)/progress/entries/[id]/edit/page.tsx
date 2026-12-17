import { Suspense } from "react";
import { notFound } from "next/navigation";
import { getTranslations } from "next-intl/server";
import { z } from "zod";
import { PageSkeleton } from "@/components/layout/page-skeleton";
import { PageHeader } from "@/features/app/components/page-header";
import { BackLink } from "@/features/growth/components/back-link";
import { CheckinEditForm } from "@/features/growth/components/checkin-form";
import { getCheckin, privateContentReady } from "@/features/growth/queries";

type Props = PageProps<"/[locale]/progress/entries/[id]/edit">;

export default async function EditEntryPage({ params }: Props) {
  const t = await getTranslations("common");
  return (
    <Suspense fallback={<PageSkeleton label={t("loading")} />}>
      <EditEntry params={params} />
    </Suspense>
  );
}

async function EditEntry({ params }: Pick<Props, "params">) {
  const { id } = await params;
  if (!z.guid().safeParse(id).success) notFound();
  const t = await getTranslations("growth.entry");
  const entry = await getCheckin(id);
  if (!entry) notFound();
  return (
    <div className="mx-auto w-full max-w-2xl">
      <BackLink href={`/progress/entries/${id}`} label={t("backToEntry")} />
      <PageHeader title={t("editTitle")} />
      <CheckinEditForm
        id={id}
        textEnabled={privateContentReady()}
        initial={{
          values: entry.values,
          note: entry.note ?? "",
          reflection: entry.reflection ?? "",
          topics: entry.topics,
        }}
      />
    </div>
  );
}
