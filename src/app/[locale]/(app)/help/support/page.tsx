import { Suspense } from "react";
import { getTranslations } from "next-intl/server";
import { PageSkeleton } from "@/components/layout/page-skeleton";
import { PageHeader } from "@/features/app/components/page-header";
import { BackLink } from "@/features/growth/components/back-link";
import { NewTicketForm } from "@/features/support/components/support-forms";
import { MyTicketList } from "@/features/support/components/support-ui";
import { getMyTickets } from "@/features/support/queries";
import { appUser } from "@/lib/auth/session";

export default async function SupportPage() {
  const t = await getTranslations("common");
  return (
    <Suspense fallback={<PageSkeleton label={t("loading")} />}>
      <Support />
    </Suspense>
  );
}

async function Support() {
  await appUser();
  const t = await getTranslations("support");
  const tickets = await getMyTickets();
  return (
    <>
      <BackLink href="/help" label={t("backToHelp")} />
      <PageHeader title={t("title")} description={t("intro")} />
      <div className="grid gap-8 lg:grid-cols-2 lg:items-start">
        <NewTicketForm />
        <section aria-labelledby="my-tickets" className="flex flex-col gap-3">
          <h2 id="my-tickets" className="text-h3">
            {t("mine.title")}
          </h2>
          <MyTicketList tickets={tickets} />
        </section>
      </div>
    </>
  );
}
