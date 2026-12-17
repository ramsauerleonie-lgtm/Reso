import { Suspense } from "react";
import { notFound } from "next/navigation";
import { getLocale, getTranslations } from "next-intl/server";
import { z } from "zod";
import { PageSkeleton } from "@/components/layout/page-skeleton";
import { PageHeader } from "@/features/app/components/page-header";
import { PostEditForm } from "@/features/community/components/composer";
import { getCategories, getGroup, getPost } from "@/features/community/queries";
import { BackLink } from "@/features/growth/components/back-link";

type Props = PageProps<"/[locale]/community/[groupId]/posts/[postId]/edit">;

export default async function EditPostPage({ params }: Props) {
  const t = await getTranslations("common");
  return (
    <Suspense fallback={<PageSkeleton label={t("loading")} />}>
      <EditPost params={params} />
    </Suspense>
  );
}

async function EditPost({ params }: Pick<Props, "params">) {
  const { groupId, postId } = await params;
  if (!z.guid().safeParse(groupId).success || !z.guid().safeParse(postId).success) notFound();
  const locale = await getLocale();
  const t = await getTranslations("community");
  const [group, post, categories] = await Promise.all([getGroup(groupId), getPost(postId), getCategories(locale)]);
  if (!group || !post || !post.mine || post.groupId !== group.id) notFound();
  return (
    <div className="mx-auto flex w-full max-w-2xl flex-col gap-6">
      <div>
        <BackLink href={`/community/${groupId}/posts/${postId}`} label={t("backToPost")} />
        <PageHeader title={t("editTitle")} />
      </div>
      <PostEditForm
        postId={post.id}
        groupId={group.id}
        categories={categories}
        initialBody={post.body}
        initialCategory={post.category}
        preModerated={group.moderationMode === "pre" && !group.canModerate}
      />
    </div>
  );
}
