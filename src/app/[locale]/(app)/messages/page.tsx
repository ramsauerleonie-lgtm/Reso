import { Suspense } from "react";
import { getFormatter, getTranslations } from "next-intl/server";
import { ChevronRight, MessageCirclePlus, MessagesSquare, Users } from "lucide-react";
import { Link } from "@/i18n/navigation";
import { PageSkeleton } from "@/components/layout/page-skeleton";
import { Avatar } from "@/components/ui/avatar";
import { Button } from "@/components/ui/button";
import { EmptyState } from "@/components/ui/empty-state";
import { PageHeader } from "@/features/app/components/page-header";
import { RestrictionNotice } from "@/features/community/components/notices";
import { RulesGate } from "@/features/community/components/rules";
import { getCommunityStatus, getConversations } from "@/features/community/queries";
import { appUser } from "@/lib/auth/session";
import { cn } from "@/lib/utils";

export default async function MessagesPage() {
  const t = await getTranslations("common");
  return (
    <Suspense fallback={<PageSkeleton label={t("loading")} />}>
      <Messages />
    </Suspense>
  );
}

/** Geschützte Nachrichten (Master-Prompt §27): Klassenchats und erlaubte 1:1-Unterhaltungen. */
async function Messages() {
  await appUser();
  const t = await getTranslations("messages");
  const format = await getFormatter();
  const [conversations, status] = await Promise.all([getConversations(), getCommunityStatus()]);
  return (
    <div className="mx-auto flex w-full max-w-2xl flex-col gap-6">
      <PageHeader
        title={t("title")}
        description={t("subtitle")}
        action={
          <Button variant="accent" size="sm" asChild>
            <Link href="/messages/new">
              <MessageCirclePlus aria-hidden />
              {t("new")}
            </Link>
          </Button>
        }
      />
      {!status.accepted ? <RulesGate /> : null}
      {status.restrictedUntil ? <RestrictionNotice until={status.restrictedUntil} /> : null}
      {conversations.length === 0 ? (
        <EmptyState icon={<MessagesSquare />} title={t("emptyTitle")} description={t("emptyText")} />
      ) : (
        <ul className="flex flex-col divide-y divide-border rounded-lg border border-border bg-surface">
          {conversations.map((c) => {
            const title = c.kind === "class" ? t("classChat", { name: c.title ?? "" }) : (c.title ?? t("unknown"));
            return (
              <li key={c.id}>
                <Link
                  href={`/messages/${c.id}`}
                  className="flex items-center gap-3 p-3 hover:bg-surface-muted focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-ring"
                >
                  {c.kind === "direct" ? (
                    <Avatar name={c.title ?? "?"} size="sm" />
                  ) : (
                    <span className="grid size-10 shrink-0 place-items-center rounded-full bg-surface-selected text-foreground">
                      <Users aria-hidden className="size-5" />
                    </span>
                  )}
                  <span className="flex min-w-0 flex-1 flex-col">
                    <span className={cn("truncate text-foreground", c.unread ? "font-semibold" : "font-medium")}>
                      {title}
                    </span>
                    <span className="truncate text-small text-body">{c.preview ?? t("noMessages")}</span>
                  </span>
                  <span className="flex shrink-0 flex-col items-end gap-1">
                    {c.lastMessageAt ? (
                      <span className="text-caption text-muted">
                        {format.dateTime(new Date(c.lastMessageAt), { dateStyle: "short" })}
                      </span>
                    ) : null}
                    {c.unread ? (
                      <span className="tabular grid min-w-6 place-items-center rounded-full bg-primary px-1.5 text-caption font-semibold text-primary-foreground">
                        {c.unread}
                        <span className="sr-only"> {t("unread")}</span>
                      </span>
                    ) : null}
                  </span>
                  <ChevronRight aria-hidden className="size-5 shrink-0 text-muted" />
                </Link>
              </li>
            );
          })}
        </ul>
      )}
      <p className="text-small text-body">{t("safetyNote")}</p>
    </div>
  );
}
