import { Suspense } from "react";
import { notFound } from "next/navigation";
import { getFormatter, getTranslations } from "next-intl/server";
import { z } from "zod";
import { PageSkeleton } from "@/components/layout/page-skeleton";
import { Card } from "@/components/ui/card";
import { PageHeader } from "@/features/app/components/page-header";
import { BackLink } from "@/features/growth/components/back-link";
import {
  AttachmentUpload,
  CloseTicketButton,
  ReplyForm,
  TicketStatusBadge,
} from "@/features/support/components/support-forms";
import { TicketAttachments, TicketMessages } from "@/features/support/components/support-ui";
import { getTicket } from "@/features/support/queries";
import { ATTACHMENTS_PER_TICKET } from "@/features/support/schemas";
import { appUser } from "@/lib/auth/session";

type Props = PageProps<"/[locale]/help/support/[ticketId]">;

export default async function TicketPage({ params }: Props) {
  const t = await getTranslations("common");
  return (
    <Suspense fallback={<PageSkeleton label={t("loading")} />}>
      <Ticket params={params} />
    </Suspense>
  );
}

async function Ticket({ params }: Pick<Props, "params">) {
  const user = await appUser();
  const { ticketId } = await params;
  if (!z.uuid().safeParse(ticketId).success) notFound();
  const ticket = await getTicket(ticketId);
  if (!ticket) notFound();
  const t = await getTranslations("support");
  const format = await getFormatter();
  const done = ticket.status === "resolved" || ticket.status === "closed";
  const adult = user.accountKind === "adult";
  return (
    <>
      <BackLink href="/help/support" label={t("backToTickets")} />
      <PageHeader
        title={ticket.subject}
        description={`${t(`topics.${ticket.topic}`)} · ${format.dateTime(new Date(ticket.createdAt), { dateStyle: "medium" })}`}
        action={<TicketStatusBadge status={ticket.status} />}
      />
      <div className="grid gap-8 lg:grid-cols-[1fr_20rem] lg:items-start">
        <div className="flex flex-col gap-6">
          <TicketMessages messages={ticket.messages} />
          <ReplyForm ticketId={ticket.id} staff={false} closed={ticket.status === "closed"} />
        </div>
        <div className="flex flex-col gap-4">
          {adult ? (
            <Card className="flex flex-col gap-3">
              <h2 className="text-h3">{t("attachments.title")}</h2>
              <TicketAttachments attachments={ticket.attachments} />
              {ticket.status !== "closed" ? (
                <AttachmentUpload ticketId={ticket.id} disabled={ticket.attachments.length >= ATTACHMENTS_PER_TICKET} />
              ) : null}
            </Card>
          ) : (
            <p className="text-small text-muted">{t("attachments.studentNote")}</p>
          )}
          {!done ? (
            <Card className="flex flex-col gap-3">
              <p className="text-small text-body">{t("thread.resolvedHint")}</p>
              <CloseTicketButton ticketId={ticket.id} />
            </Card>
          ) : null}
        </div>
      </div>
    </>
  );
}
