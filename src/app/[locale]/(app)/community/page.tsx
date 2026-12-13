import { Suspense } from "react";
import { getFormatter, getTranslations } from "next-intl/server";
import { Bookmark, ChevronRight, MessagesSquare, Plus, ShieldCheck, Users } from "lucide-react";
import { Link } from "@/i18n/navigation";
import { PageSkeleton } from "@/components/layout/page-skeleton";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { EmptyState } from "@/components/ui/empty-state";
import { PageHeader } from "@/features/app/components/page-header";
import { GROUP_ICONS } from "@/features/community/components/community-ui";
import { RestrictionNotice } from "@/features/community/components/notices";
import { RulesGate } from "@/features/community/components/rules";
import { getCommunityStatus, getMyGroups } from "@/features/community/queries";
import { isGlobalGroup } from "@/features/community/schemas";
import { appUser } from "@/lib/auth/session";

export default async function CommunityPage() {
  const t = await getTranslations("common");
  return (
    <Suspense fallback={<PageSkeleton label={t("loading")} />}>
      <Community />
    </Suspense>
  );
}

/** Meine Gruppen (Master-Prompt §26): Klasse, Schule, Programm-/eigene Gruppen, übergreifende Räume. */
async function Community() {
  const user = await appUser();
  const t = await getTranslations("community");
  const format = await getFormatter();
  const [groups, status] = await Promise.all([getMyGroups(), getCommunityStatus()]);
  const isTeacher = user.roles.includes("teacher");
  const canModerate = status.isModerator || groups.some((g) => g.canModerate);

  return (
    <div className="flex flex-col gap-6">
      <PageHeader
        title={t("title")}
        description={t("subtitle")}
        action={
          isTeacher ? (
            <Button variant="secondary" size="sm" asChild>
              <Link href="/community/new">
                <Plus aria-hidden />
                {t("newGroup")}
              </Link>
            </Button>
          ) : undefined
        }
      />
      {!status.accepted ? <RulesGate /> : null}
      {status.restrictedUntil ? <RestrictionNotice until={status.restrictedUntil} /> : null}

      <nav aria-label={t("quickLinks")} className="flex flex-wrap gap-2">
        <Button variant="secondary" size="sm" asChild>
          <Link href="/messages">
            <MessagesSquare aria-hidden />
            {t("messagesLink")}
            {status.unreadMessages ? <Badge tone="next">{status.unreadMessages}</Badge> : null}
          </Link>
        </Button>
        <Button variant="secondary" size="sm" asChild>
          <Link href="/community/saved">
            <Bookmark aria-hidden />
            {t("savedLink")}
          </Link>
        </Button>
        <Button variant="secondary" size="sm" asChild>
          <Link href="/community/rules">
            <ShieldCheck aria-hidden />
            {t("rulesLink")}
          </Link>
        </Button>
        {canModerate ? (
          <Button variant="secondary" size="sm" asChild>
            <Link href="/moderation">
              <ShieldCheck aria-hidden />
              {t("moderationLink")}
              {status.moderationOpen ? <Badge tone="next">{status.moderationOpen}</Badge> : null}
            </Link>
          </Button>
        ) : null}
      </nav>

      {groups.length === 0 ? (
        <EmptyState icon={<Users />} title={t("emptyTitle")} description={t("emptyText")} />
      ) : (
        <ul className="grid gap-3 md:grid-cols-2">
          {groups.map((g) => {
            const Icon = GROUP_ICONS[g.kind];
            const title = isGlobalGroup(g.kind) ? t(`kinds.${g.kind}`) : (g.title ?? t(`kinds.${g.kind}`));
            return (
              <li key={g.id}>
                <Link
                  href={`/community/${g.id}`}
                  className="flex h-full items-center gap-4 rounded-lg border border-border bg-surface p-4 shadow-card transition-colors hover:border-border-strong focus-visible:outline-2 focus-visible:outline-ring"
                >
                  <span className="grid size-12 shrink-0 place-items-center rounded-md bg-surface-selected text-foreground">
                    <Icon aria-hidden className="size-6" strokeWidth={1.75} />
                  </span>
                  <span className="flex min-w-0 flex-1 flex-col gap-1">
                    <span className="truncate font-semibold text-foreground">{title}</span>
                    <span className="text-small text-body">
                      {t(`kindLabels.${g.kind}`)}
                      {g.schoolName && g.kind !== "school" ? ` · ${g.schoolName}` : ""}
                    </span>
                    <span className="flex flex-wrap gap-1.5 text-caption text-muted">
                      {t("postCount", { count: g.postCount })}
                      {g.lastActivityAt
                        ? ` · ${t("lastActivity", { date: format.dateTime(new Date(g.lastActivityAt), { dateStyle: "medium" }) })}`
                        : ""}
                    </span>
                    {g.moderationMode === "pre" ? (
                      <Badge tone="info" className="self-start">
                        {t("preModeratedBadge")}
                      </Badge>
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
