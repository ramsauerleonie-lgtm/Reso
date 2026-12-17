import { Suspense } from "react";
import { notFound } from "next/navigation";
import { getTranslations } from "next-intl/server";
import { z } from "zod";
import { PageSkeleton } from "@/components/layout/page-skeleton";
import { PageHeader } from "@/features/app/components/page-header";
import { ChatView } from "@/features/community/components/chat";
import { BlockContactButton } from "@/features/community/components/lists";
import { RulesGate } from "@/features/community/components/rules";
import { getCommunityStatus, getConversation, getMessages } from "@/features/community/queries";
import { BackLink } from "@/features/growth/components/back-link";
import { appUser } from "@/lib/auth/session";
import { createSupabaseServerClient } from "@/lib/supabase/server";

type Props = PageProps<"/[locale]/messages/[id]">;

export default async function ConversationPage({ params }: Props) {
  const t = await getTranslations("common");
  return (
    <Suspense fallback={<PageSkeleton label={t("loading")} />}>
      <Conversation params={params} />
    </Suspense>
  );
}

async function Conversation({ params }: Pick<Props, "params">) {
  const { id } = await params;
  if (!z.guid().safeParse(id).success) notFound();
  const user = await appUser();
  const t = await getTranslations("messages");
  const [conversation, messages, status] = await Promise.all([
    getConversation(id),
    getMessages(id),
    getCommunityStatus(),
  ]);
  if (!conversation) notFound();
  // Beim Öffnen als gelesen markieren (eigene Lesemarke).
  const supabase = await createSupabaseServerClient();
  await supabase.rpc("mark_conversation_read", { p_conversation: id });
  const title =
    conversation.kind === "class"
      ? t("classChat", { name: conversation.title ?? "" })
      : (conversation.title ?? t("unknown"));
  const description =
    conversation.kind === "class"
      ? t("classChatText")
      : conversation.kind === "group"
        ? t("groupChatText")
        : t("directText");
  // Klassenchat: Klassenlehrkräfte moderieren (DB prüft is_class_teacher).
  const canModerate = conversation.kind === "class" && user.roles.includes("teacher");

  return (
    <div className="mx-auto flex w-full max-w-2xl flex-col gap-4">
      <div>
        <BackLink href="/messages" label={t("back")} />
        <PageHeader
          title={title}
          description={description}
          action={
            conversation.kind === "direct" && conversation.otherUserId ? (
              <BlockContactButton userId={conversation.otherUserId} name={conversation.title} />
            ) : undefined
          }
        />
      </div>
      {!status.accepted ? <RulesGate /> : null}
      <ChatView
        conversationId={id}
        initialMessages={messages}
        canSend={conversation.canSend && status.accepted && !status.restrictedUntil}
        canModerate={canModerate}
        studentSpace={conversation.kind === "class"}
      />
    </div>
  );
}
