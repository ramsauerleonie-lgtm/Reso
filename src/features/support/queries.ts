import "server-only";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import type { Priority, TicketStatus, Topic } from "./schemas";

/** Support-Lesezugriffe – ausschließlich über geprüfte Datenbankfunktionen. */

export type MyTicket = {
  id: string;
  topic: Topic;
  subject: string;
  status: TicketStatus;
  createdAt: string;
  lastActivityAt: string;
  hasStaffReply: boolean;
};

export async function getMyTickets(): Promise<MyTicket[]> {
  const supabase = await createSupabaseServerClient();
  const { data } = await supabase.rpc("my_support_tickets");
  return (data ?? []).map((t) => ({
    id: t.id,
    topic: t.topic as Topic,
    subject: t.subject,
    status: t.status as TicketStatus,
    createdAt: t.created_at,
    lastActivityAt: t.last_activity_at,
    hasStaffReply: t.has_staff_reply,
  }));
}

export type TicketMessage = {
  id: string;
  body: string;
  isInternal: boolean;
  isStaff: boolean;
  isMine: boolean;
  author: string;
  createdAt: string;
};
export type TicketAttachment = { id: string; name: string; mimeType: string; sizeBytes: number; createdAt: string };
export type TicketDetail = {
  id: string;
  topic: Topic;
  subject: string;
  status: TicketStatus;
  priority: Priority | null;
  createdAt: string;
  isStaff: boolean;
  isDemo: boolean;
  assigneeId: string | null;
  assigneeName: string | null;
  requester: { id: string; name: string; accountKind: string; roles: string[]; schools: string[] } | null;
  messages: TicketMessage[];
  attachments: TicketAttachment[];
};

type RawDetail = {
  id: string;
  topic: Topic;
  subject: string;
  status: TicketStatus;
  priority: Priority | null;
  created_at: string;
  is_staff: boolean;
  is_demo: boolean;
  assignee_id: string | null;
  assignee_name: string | null;
  requester: { id: string; name: string; account_kind: string; roles: string[]; schools: string[] } | null;
  messages: {
    id: string;
    body: string;
    is_internal: boolean;
    is_staff: boolean;
    is_mine: boolean;
    author: string;
    created_at: string;
  }[];
  attachments: { id: string; name: string; mime_type: string; size_bytes: number; created_at: string }[];
};

export async function getTicket(ticketId: string): Promise<TicketDetail | null> {
  const supabase = await createSupabaseServerClient();
  const { data, error } = await supabase.rpc("support_ticket_detail", { p_ticket: ticketId });
  if (error || !data) return null;
  const d = data as unknown as RawDetail;
  return {
    id: d.id,
    topic: d.topic,
    subject: d.subject,
    status: d.status,
    priority: d.priority,
    createdAt: d.created_at,
    isStaff: d.is_staff,
    isDemo: d.is_demo,
    assigneeId: d.assignee_id,
    assigneeName: d.assignee_name,
    requester: d.requester
      ? {
          id: d.requester.id,
          name: d.requester.name,
          accountKind: d.requester.account_kind,
          roles: d.requester.roles ?? [],
          schools: d.requester.schools ?? [],
        }
      : null,
    messages: (d.messages ?? []).map((m) => ({
      id: m.id,
      body: m.body,
      isInternal: m.is_internal,
      isStaff: m.is_staff,
      isMine: m.is_mine,
      author: m.author,
      createdAt: m.created_at,
    })),
    attachments: (d.attachments ?? []).map((a) => ({
      id: a.id,
      name: a.name,
      mimeType: a.mime_type,
      sizeBytes: a.size_bytes,
      createdAt: a.created_at,
    })),
  };
}

export type QueueRow = {
  id: string;
  topic: Topic;
  subject: string;
  status: TicketStatus;
  priority: Priority;
  requesterName: string | null;
  requesterKind: string | null;
  assigneeName: string | null;
  createdAt: string;
  lastActivityAt: string;
  isDemo: boolean;
  waitingForStaff: boolean;
};

export async function getSupportQueue(status: TicketStatus | null, mine: boolean): Promise<QueueRow[]> {
  const supabase = await createSupabaseServerClient();
  const { data } = await supabase.rpc("support_queue", { p_status: status ?? undefined, p_mine: mine });
  return (data ?? []).map((t) => ({
    id: t.id,
    topic: t.topic as Topic,
    subject: t.subject,
    status: t.status as TicketStatus,
    priority: t.priority as Priority,
    requesterName: t.requester_name,
    requesterKind: t.requester_kind,
    assigneeName: t.assignee_name,
    createdAt: t.created_at,
    lastActivityAt: t.last_activity_at,
    isDemo: t.is_demo,
    waitingForStaff: t.waiting_for_staff,
  }));
}

export async function getSupportStaff() {
  const supabase = await createSupabaseServerClient();
  const { data } = await supabase.rpc("support_staff");
  return (data ?? []).map((s) => ({ id: s.id, name: s.name }));
}
