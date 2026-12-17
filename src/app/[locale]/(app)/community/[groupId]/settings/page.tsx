import { Suspense } from "react";
import { notFound } from "next/navigation";
import { getTranslations } from "next-intl/server";
import { z } from "zod";
import { PageSkeleton } from "@/components/layout/page-skeleton";
import { PageHeader } from "@/features/app/components/page-header";
import { GroupSettingsForm } from "@/features/community/components/group-forms";
import { getGroup, getGroupMembers, getGroupSchool, getMemberCandidates } from "@/features/community/queries";
import { isGlobalGroup } from "@/features/community/schemas";
import { BackLink } from "@/features/growth/components/back-link";

type Props = PageProps<"/[locale]/community/[groupId]/settings">;

export default async function GroupSettingsPage({ params }: Props) {
  const t = await getTranslations("common");
  return (
    <Suspense fallback={<PageSkeleton label={t("loading")} />}>
      <GroupSettings params={params} />
    </Suspense>
  );
}

async function GroupSettings({ params }: Pick<Props, "params">) {
  const { groupId } = await params;
  if (!z.guid().safeParse(groupId).success) notFound();
  const t = await getTranslations("community");
  const group = await getGroup(groupId);
  if (!group || !group.canModerate) notFound();
  let candidates = null;
  let members: string[] = [];
  if (group.kind === "custom") {
    const schoolId = await getGroupSchool(groupId);
    [candidates, members] = await Promise.all([
      schoolId ? getMemberCandidates(schoolId) : [],
      getGroupMembers(groupId),
    ]);
  }
  const title = isGlobalGroup(group.kind) ? t(`kinds.${group.kind}`) : (group.title ?? t(`kinds.${group.kind}`));
  return (
    <div className="mx-auto flex w-full max-w-2xl flex-col gap-6">
      <div>
        <BackLink href={`/community/${groupId}`} label={t("backToGroup", { name: title })} />
        <PageHeader title={t("groupSettings")} description={title} />
      </div>
      <GroupSettingsForm group={group} candidates={candidates} members={members} />
    </div>
  );
}
