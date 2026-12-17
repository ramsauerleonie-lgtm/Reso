import { Suspense } from "react";
import { notFound } from "next/navigation";
import { getLocale, getTranslations } from "next-intl/server";
import { MessagesSquare, Settings } from "lucide-react";
import { z } from "zod";
import { Link } from "@/i18n/navigation";
import { PageSkeleton } from "@/components/layout/page-skeleton";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { EmptyState } from "@/components/ui/empty-state";
import { PageHeader } from "@/features/app/components/page-header";
import { Composer } from "@/features/community/components/composer";
import { RestrictionNotice } from "@/features/community/components/notices";
import { PostCard } from "@/features/community/components/post-card";
import { RulesGate } from "@/features/community/components/rules";
import { getCategories, getCommunityStatus, getFeed, getGroup } from "@/features/community/queries";
import { isGlobalGroup, isStudentSpace } from "@/features/community/schemas";
import { BackLink } from "@/features/growth/components/back-link";
import { LinkTabs } from "@/features/growth/components/link-tabs";

type Props = PageProps<"/[locale]/community/[groupId]">;

export default async function GroupPage({ params, searchParams }: Props) {
  const t = await getTranslations("common");
  return (
    <Suspense fallback={<PageSkeleton label={t("loading")} />}>
      <GroupFeed params={params} searchParams={searchParams} />
    </Suspense>
  );
}

async function GroupFeed({ params, searchParams }: Pick<Props, "params" | "searchParams">) {
  const { groupId } = await params;
  const sp = await searchParams;
  if (!z.guid().safeParse(groupId).success) notFound();
  const locale = await getLocale();
  const t = await getTranslations("community");
  const [group, categories, status] = await Promise.all([
    getGroup(groupId),
    getCategories(locale),
    getCommunityStatus(),
  ]);
  if (!group) notFound();

  const category =
    typeof sp.category === "string" && categories.some((c) => c.key === sp.category) ? sp.category : undefined;
  const before = typeof sp.before === "string" && !Number.isNaN(Date.parse(sp.before)) ? sp.before : undefined;
  const { posts, nextBefore } = await getFeed(groupId, { category, before });
  const labels = Object.fromEntries(categories.map((c) => [c.key, c.label]));
  const title = isGlobalGroup(group.kind) ? t(`kinds.${group.kind}`) : (group.title ?? t(`kinds.${group.kind}`));
  const base = `/community/${groupId}`;
  const canWrite = status.accepted && !status.restrictedUntil && (group.postingEnabled || group.canModerate);

  return (
    <div className="mx-auto flex w-full max-w-2xl flex-col gap-6">
      <div>
        <BackLink href="/community" label={t("backToCommunity")} />
        <PageHeader
          title={title}
          description={group.description ?? t(`kindDescriptions.${group.kind}`)}
          action={
            group.canModerate ? (
              <Button variant="secondary" size="icon" asChild>
                <Link href={`${base}/settings`} aria-label={t("groupSettings")}>
                  <Settings aria-hidden />
                </Link>
              </Button>
            ) : undefined
          }
        />
        <div className="-mt-3 flex flex-wrap gap-2">
          {group.moderationMode === "pre" ? <Badge tone="info">{t("preModeratedBadge")}</Badge> : null}
          {group.allowAnonymous ? <Badge tone="neutral">{t("anonymousAllowed")}</Badge> : null}
          {!group.postingEnabled ? <Badge tone="neutral">{t("postingClosed")}</Badge> : null}
        </div>
      </div>

      {!status.accepted ? <RulesGate /> : null}
      {status.restrictedUntil ? <RestrictionNotice until={status.restrictedUntil} /> : null}
      {canWrite ? (
        <Composer
          groupId={groupId}
          categories={categories}
          allowAnonymous={group.allowAnonymous}
          preModerated={group.moderationMode === "pre" && !group.canModerate}
        />
      ) : null}

      <LinkTabs
        label={t("categoryFilter")}
        active={category ?? "all"}
        tabs={[
          { key: "all", href: base, label: t("allCategories") },
          ...categories.map((c) => ({ key: c.key, href: `${base}?category=${c.key}`, label: c.label })),
        ]}
      />

      {posts.length === 0 ? (
        <EmptyState icon={<MessagesSquare />} title={t("feedEmptyTitle")} description={t("feedEmptyText")} />
      ) : (
        <ul className="flex flex-col gap-4" aria-label={t("feedLabel")}>
          {posts.map((post) => (
            <li key={post.id}>
              <PostCard
                post={post}
                categoryLabel={labels[post.category] ?? post.category}
                studentSpace={isStudentSpace(group.kind)}
                canModerate={group.canModerate}
              />
            </li>
          ))}
        </ul>
      )}
      {nextBefore ? (
        <Button variant="secondary" className="self-center" asChild>
          <Link href={`${base}?${new URLSearchParams({ ...(category ? { category } : {}), before: nextBefore })}`}>
            {t("olderPosts")}
          </Link>
        </Button>
      ) : before ? (
        <Button variant="ghost" className="self-center" asChild>
          <Link href={category ? `${base}?category=${category}` : base}>{t("newestPosts")}</Link>
        </Button>
      ) : null}
    </div>
  );
}
