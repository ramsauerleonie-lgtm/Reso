import { HeartHandshake, MessagesSquare, UsersRound } from "lucide-react";
import { getTranslations } from "next-intl/server";
import { Link } from "@/i18n/navigation";
import { Avatar } from "@/components/ui/avatar";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { EmptyState } from "@/components/ui/empty-state";
import { PageHeader } from "@/features/app/components/page-header";
import { getMyChildren } from "@/features/family/queries";
import { appUser } from "@/lib/auth/session";

export default async function FamilyHomePage() {
  const t = await getTranslations();
  const user = await appUser();
  const children = await getMyChildren(user.id);
  const name = user.displayName;
  return (
    <>
      <PageHeader title={name ? t("app.greeting", { name }) : t("app.greetingAnonymous")} />
      {children.length === 0 ? (
        <EmptyState
          icon={<HeartHandshake />}
          title={t("family.noChildrenTitle")}
          description={t("family.noChildrenText")}
          action={
            <Button asChild variant="accent" size="md">
              <Link href="/family/children">{t("family.linkTitle")}</Link>
            </Button>
          }
        />
      ) : (
        <section aria-labelledby="children">
          <h2 id="children" className="mb-3 text-h3">
            {t("family.childrenTitle")}
          </h2>
          <ul className="grid gap-3 sm:grid-cols-2">
            {children.map((c) => (
              <li key={c.linkId}>
                <Card className="flex items-center gap-4">
                  <Avatar name={c.name} />
                  <p className="font-semibold text-foreground">{c.name}</p>
                </Card>
              </li>
            ))}
          </ul>
          <p className="mt-4 text-small text-muted">{t("family.privacyNote")}</p>
        </section>
      )}
      <nav aria-label={t("family.communityLabel")} className="mt-8 grid gap-3 sm:grid-cols-2">
        <Button asChild variant="secondary" size="lg">
          <Link href="/messages">
            <MessagesSquare aria-hidden />
            {t("family.messagesLink")}
          </Link>
        </Button>
        <Button asChild variant="secondary" size="lg">
          <Link href="/community">
            <UsersRound aria-hidden />
            {t("family.communityLink")}
          </Link>
        </Button>
      </nav>
    </>
  );
}
