import { Suspense } from "react";
import { getLocale, getTranslations } from "next-intl/server";
import { Bookmark } from "lucide-react";
import { PageSkeleton } from "@/components/layout/page-skeleton";
import { EmptyState } from "@/components/ui/empty-state";
import { PageHeader } from "@/features/app/components/page-header";
import { PostCard } from "@/features/community/components/post-card";
import { getCategories, getMyGroups, getSavedPosts } from "@/features/community/queries";
import { isGlobalGroup, isStudentSpace } from "@/features/community/schemas";
import { BackLink } from "@/features/growth/components/back-link";
import { appUser } from "@/lib/auth/session";

export default async function SavedPostsPage() {
  const t = await getTranslations("common");
  return (
    <Suspense fallback={<PageSkeleton label={t("loading")} />}>
      <SavedPosts />
    </Suspense>
  );
}

async function SavedPosts() {
  await appUser();
  const locale = await getLocale();
  const t = await getTranslations("community");
  const [posts, groups, categories] = await Promise.all([getSavedPosts(), getMyGroups(), getCategories(locale)]);
  const byId = new Map(groups.map((g) => [g.id, g]));
  const labels = Object.fromEntries(categories.map((c) => [c.key, c.label]));
  return (
    <div className="mx-auto flex w-full max-w-2xl flex-col gap-6">
      <div>
        <BackLink href="/community" label={t("backToCommunity")} />
        <PageHeader title={t("savedTitle")} description={t("savedText")} />
      </div>
      {posts.length === 0 ? (
        <EmptyState icon={<Bookmark />} title={t("savedEmptyTitle")} description={t("savedEmptyText")} />
      ) : (
        <ul className="flex flex-col gap-4">
          {posts.map((post) => {
            const group = byId.get(post.groupId);
            const groupLabel = group
              ? isGlobalGroup(group.kind)
                ? t(`kinds.${group.kind}`)
                : (group.title ?? t(`kinds.${group.kind}`))
              : undefined;
            return (
              <li key={post.id}>
                <PostCard
                  post={post}
                  categoryLabel={labels[post.category] ?? post.category}
                  studentSpace={group ? isStudentSpace(group.kind) : true}
                  canModerate={group?.canModerate ?? false}
                  groupLabel={groupLabel}
                />
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}
