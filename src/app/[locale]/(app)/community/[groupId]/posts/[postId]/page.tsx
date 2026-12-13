import { Suspense } from "react";
import { notFound } from "next/navigation";
import { getLocale, getTranslations } from "next-intl/server";
import { z } from "zod";
import { PageSkeleton } from "@/components/layout/page-skeleton";
import { CommentSection } from "@/features/community/components/comments";
import { PostCard } from "@/features/community/components/post-card";
import { RulesGate } from "@/features/community/components/rules";
import { getCategories, getComments, getCommunityStatus, getGroup, getPost } from "@/features/community/queries";
import { isGlobalGroup, isStudentSpace } from "@/features/community/schemas";
import { BackLink } from "@/features/growth/components/back-link";

type Props = PageProps<"/[locale]/community/[groupId]/posts/[postId]">;

export default async function PostPage({ params }: Props) {
  const t = await getTranslations("common");
  return (
    <Suspense fallback={<PageSkeleton label={t("loading")} />}>
      <PostDetail params={params} />
    </Suspense>
  );
}

async function PostDetail({ params }: Pick<Props, "params">) {
  const { groupId, postId } = await params;
  if (!z.uuid().safeParse(groupId).success || !z.uuid().safeParse(postId).success) notFound();
  const locale = await getLocale();
  const t = await getTranslations("community");
  const [group, post, categories, status] = await Promise.all([
    getGroup(groupId),
    getPost(postId),
    getCategories(locale),
    getCommunityStatus(),
  ]);
  if (!group || !post || post.groupId !== group.id) notFound();
  const comments = post.status === "published" ? await getComments(postId) : [];
  const label = categories.find((c) => c.key === post.category)?.label ?? post.category;
  const groupTitle = isGlobalGroup(group.kind) ? t(`kinds.${group.kind}`) : (group.title ?? t(`kinds.${group.kind}`));

  return (
    <div className="mx-auto flex w-full max-w-2xl flex-col gap-6">
      <div>
        <BackLink href={`/community/${groupId}`} label={t("backToGroup", { name: groupTitle })} />
        <h1 className="sr-only">{t("postTitle")}</h1>
      </div>
      <PostCard
        post={post}
        categoryLabel={label}
        studentSpace={isStudentSpace(group.kind)}
        canModerate={group.canModerate}
        detail
      />
      {post.status === "published" ? (
        <>
          {!status.accepted ? <RulesGate /> : null}
          <CommentSection
            postId={post.id}
            comments={comments}
            allowAnonymous={group.allowAnonymous}
            preModerated={group.moderationMode === "pre" && !group.canModerate}
            studentSpace={isStudentSpace(group.kind)}
            canModerate={group.canModerate}
            canWrite={status.accepted && !status.restrictedUntil}
          />
        </>
      ) : null}
    </div>
  );
}
