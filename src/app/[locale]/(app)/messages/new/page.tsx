import { Suspense } from "react";
import { getTranslations } from "next-intl/server";
import { UserRound } from "lucide-react";
import { PageSkeleton } from "@/components/layout/page-skeleton";
import { EmptyState } from "@/components/ui/empty-state";
import { PageHeader } from "@/features/app/components/page-header";
import { ContactList } from "@/features/community/components/lists";
import { RulesGate } from "@/features/community/components/rules";
import { getCommunityStatus, getContacts } from "@/features/community/queries";
import { BackLink } from "@/features/growth/components/back-link";
import { appUser } from "@/lib/auth/session";

export default async function NewMessagePage() {
  const t = await getTranslations("common");
  return (
    <Suspense fallback={<PageSkeleton label={t("loading")} />}>
      <NewMessage />
    </Suspense>
  );
}

/** Nur erlaubte Kontakte (Mitschüler:innen, Kolleg:innen, Eltern ↔ Lehrkräfte des Kindes). */
async function NewMessage() {
  const user = await appUser();
  const t = await getTranslations("messages");
  const [contacts, status] = await Promise.all([getContacts(), getCommunityStatus()]);
  return (
    <div className="mx-auto flex w-full max-w-2xl flex-col gap-6">
      <div>
        <BackLink href="/messages" label={t("back")} />
        <PageHeader
          title={t("newTitle")}
          description={user.accountKind === "student" ? t("newTextStudent") : t("newTextAdult")}
        />
      </div>
      {!status.accepted ? (
        <RulesGate />
      ) : contacts.length === 0 ? (
        <EmptyState icon={<UserRound />} title={t("noContactsTitle")} description={t("noContactsText")} />
      ) : (
        <ContactList contacts={contacts} />
      )}
    </div>
  );
}
