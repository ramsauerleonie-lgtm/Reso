import { Suspense } from "react";
import { notFound } from "next/navigation";
import { getFormatter, getTranslations } from "next-intl/server";
import { z } from "zod";
import { PageSkeleton } from "@/components/layout/page-skeleton";
import { Badge } from "@/components/ui/badge";
import { Card } from "@/components/ui/card";
import { PageHeader } from "@/features/app/components/page-header";
import { NoPermission } from "@/features/admin/components/no-permission";
import { getMyPermissions } from "@/features/admin/queries";
import { BackLink } from "@/features/growth/components/back-link";
import {
  AttachmentUpload,
  PriorityBadge,
  ReplyForm,
  StaffControls,
  TicketStatusBadge,
} from "@/features/support/components/support-forms";
import { TicketAttachments, TicketMessages } from "@/features/support/components/support-ui";
import { getSupportStaff, getTicket } from "@/features/support/queries";
import { ATTACHMENTS_PER_TICKET } from "@/features/support/schemas";
import { Link } from "@/i18n/navigation";
import { appUser } from "@/lib/auth/session";
import type { DbRoleKey } from "@/lib/roles";

type Props = PageProps<"/[locale]/admin/support/[ticketId]">;

export default async function AdminTicketPage({ params }: Props) {
  const t = await getTranslations("common");
  return (
    <Suspense fallback={<PageSkeleton label={t("loading")} />}>
      <AdminTicket params={params} />
    </Suspense>
  );
}

/** Ticket für den Support: Verlauf, interne Notizen, Stammdaten der anfragenden Person – keine privaten Inhalte. */
async function AdminTicket({ params }: Pick<Props, "params">) {
  await appUser();
  const { ticketId } = await params;
  if (!z.uuid().safeParse(ticketId).success) notFound();
  const perms = await getMyPermissions();
  if (!perms.has("support.manage")) return <NoPermission />;
  const ticket = await getTicket(ticketId);
  if (!ticket || !ticket.isStaff) notFound();
  const t = await getTranslations("support");
  const tr = await getTranslations("app.profile.roleNames");
  const [staff, format] = await Promise.all([getSupportStaff(), getFormatter()]);
  return (
    <>
      <BackLink href="/admin/support" label={t("queue.back")} />
      <PageHeader
        title={ticket.subject}
        description={`${t(`topics.${ticket.topic}`)} · ${format.dateTime(new Date(ticket.createdAt), { dateStyle: "medium", timeStyle: "short" })}`}
        action={
          <div className="flex flex-wrap gap-2">
            {ticket.isDemo ? <Badge>DEMO</Badge> : null}
            {ticket.priority ? <PriorityBadge priority={ticket.priority} /> : null}
            <TicketStatusBadge status={ticket.status} />
          </div>
        }
      />
      <div className="grid gap-8 lg:grid-cols-[1fr_22rem] lg:items-start">
        <div className="flex flex-col gap-6">
          <TicketMessages messages={ticket.messages} />
          <ReplyForm ticketId={ticket.id} staff closed={ticket.status === "closed"} />
        </div>
        <div className="flex flex-col gap-4">
          <Card className="flex flex-col gap-3">
            <h2 className="text-h3">{t("staff.title")}</h2>
            <StaffControls
              ticketId={ticket.id}
              status={ticket.status}
              priority={ticket.priority ?? "normal"}
              assigneeId={ticket.assigneeId}
              staff={staff}
            />
          </Card>
          {ticket.requester ? (
            <Card className="flex flex-col gap-2">
              <h2 className="text-h3">{t("staff.requester")}</h2>
              <p className="text-small font-medium text-foreground">{ticket.requester.name}</p>
              <p className="text-small text-body">
                {ticket.requester.roles.map((r) => tr(r as DbRoleKey)).join(", ") || "–"}
              </p>
              {ticket.requester.schools.length ? (
                <p className="text-small text-body">{ticket.requester.schools.join(", ")}</p>
              ) : null}
              {perms.has("users.read") ? (
                <Link
                  href={`/admin/users/${ticket.requester.id}`}
                  className="inline-flex min-h-11 items-center text-small font-medium text-foreground underline underline-offset-4"
                >
                  {t("staff.toUser")}
                </Link>
              ) : null}
              <p className="text-caption text-muted">{t("staff.privacyNote")}</p>
            </Card>
          ) : null}
          <Card className="flex flex-col gap-3">
            <h2 className="text-h3">{t("attachments.title")}</h2>
            <TicketAttachments attachments={ticket.attachments} />
            {ticket.status !== "closed" ? (
              <AttachmentUpload ticketId={ticket.id} disabled={ticket.attachments.length >= ATTACHMENTS_PER_TICKET} />
            ) : null}
          </Card>
        </div>
      </div>
    </>
  );
}
