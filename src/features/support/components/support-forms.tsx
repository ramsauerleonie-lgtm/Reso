"use client";

import { useRef, useState, useTransition } from "react";
import { Paperclip, Send } from "lucide-react";
import { useTranslations } from "next-intl";
import { useRouter } from "@/i18n/navigation";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { ConfirmDialog } from "@/components/ui/dialog";
import { TextAreaField, TextField } from "@/components/ui/field";
import { SelectField } from "@/components/ui/select-field";
import { Switch } from "@/components/ui/switch";
import { useToast } from "@/components/ui/toast";
import {
  addMessageAction,
  closeMyTicketAction,
  createAttachmentAction,
  createTicketAction,
  finishAttachmentAction,
  updateTicketAction,
  type SupportResult,
} from "../actions";
import {
  ATTACHMENT_MIMES,
  attachmentProblem,
  PRIORITIES,
  TICKET_STATUSES,
  TOPICS,
  type Priority,
  type TicketStatus,
  type Topic,
} from "../schemas";

function useSupportAction() {
  const tErr = useTranslations("support.errors");
  const { toast } = useToast();
  const [pending, startTransition] = useTransition();
  function run<T>(
    action: () => Promise<SupportResult<T>>,
    options: { success?: string; onDone?: (data: T | undefined) => void } = {},
  ) {
    startTransition(async () => {
      const r = await action();
      if (r.ok) {
        if (options.success) toast({ title: options.success, tone: "success" });
        options.onDone?.(r.data);
      } else toast({ title: tErr(r.error), tone: "error" });
    });
  }
  return { run, pending };
}

export function TicketStatusBadge({ status }: { status: TicketStatus }) {
  const t = useTranslations("support.statuses");
  const tone = status === "waiting" ? "next" : status === "resolved" || status === "closed" ? "outline" : "info";
  return <Badge tone={tone}>{t(status)}</Badge>;
}

export function PriorityBadge({ priority }: { priority: Priority }) {
  const t = useTranslations("support.priorities");
  return <Badge tone={priority === "urgent" || priority === "high" ? "danger" : "neutral"}>{t(priority)}</Badge>;
}

/** Neue Anfrage. Hinweis: keine sensiblen Inhalte (Check-ins, Passwörter) mitschicken. */
export function NewTicketForm() {
  const t = useTranslations("support.new");
  const tt = useTranslations("support.topics");
  const router = useRouter();
  const { run, pending } = useSupportAction();
  const [topic, setTopic] = useState<Topic>("technical");
  const [subject, setSubject] = useState("");
  const [body, setBody] = useState("");
  const [error, setError] = useState<string | null>(null);
  return (
    <Card>
      <h2 className="text-h3">{t("title")}</h2>
      <p className="mt-1 mb-4 text-small text-body">{t("text")}</p>
      <form
        noValidate
        className="flex flex-col gap-4"
        onSubmit={(e) => {
          e.preventDefault();
          if (subject.trim().length < 3 || !body.trim()) return setError(t("required"));
          setError(null);
          run(() => createTicketAction({ topic, subject, body }), {
            success: t("sent"),
            onDone: (id) => id && router.push(`/help/support/${id}`),
          });
        }}
      >
        <SelectField
          label={t("topic")}
          value={topic}
          onChange={(v) => setTopic(v as Topic)}
          options={TOPICS.map((x) => ({ value: x, label: tt(x) }))}
          hint={topic === "privacy" ? t("privacyHint") : undefined}
        />
        <TextField label={t("subject")} value={subject} maxLength={120} onChange={(e) => setSubject(e.target.value)} />
        <TextAreaField
          label={t("body")}
          hint={t("bodyHint")}
          value={body}
          maxLength={5000}
          counter
          onChange={(e) => setBody(e.target.value)}
        />
        {error ? (
          <p role="alert" className="text-small text-danger">
            {error}
          </p>
        ) : null}
        <Button type="submit" variant="primary" loading={pending} className="self-start">
          <Send aria-hidden />
          {t("submit")}
        </Button>
      </form>
    </Card>
  );
}

/** Antwort im Verlauf; Support kann zusätzlich interne Notizen schreiben. */
export function ReplyForm({ ticketId, staff, closed }: { ticketId: string; staff: boolean; closed: boolean }) {
  const t = useTranslations("support.thread");
  const { run, pending } = useSupportAction();
  const [body, setBody] = useState("");
  const [internal, setInternal] = useState(false);
  if (closed && !staff) return <p className="text-small text-muted">{t("closedText")}</p>;
  return (
    <form
      noValidate
      className="flex flex-col gap-3"
      onSubmit={(e) => {
        e.preventDefault();
        if (!body.trim()) return;
        run(() => addMessageAction({ ticketId, body, internal }), {
          success: internal ? t("noteSaved") : t("sent"),
          onDone: () => setBody(""),
        });
      }}
    >
      <TextAreaField
        label={internal ? t("noteLabel") : t("replyLabel")}
        value={body}
        maxLength={5000}
        counter
        onChange={(e) => setBody(e.target.value)}
      />
      {staff ? (
        <Switch
          label={t("internal")}
          description={t("internalHint")}
          checked={internal}
          onCheckedChange={setInternal}
        />
      ) : null}
      <Button type="submit" variant="accent" loading={pending} disabled={!body.trim()} className="self-start">
        <Send aria-hidden />
        {internal ? t("saveNote") : t("send")}
      </Button>
    </form>
  );
}

/** Anhang (nur Erwachsene, Bild/PDF bis 5 MB) – direkt in den privaten Speicher. */
export function AttachmentUpload({ ticketId, disabled }: { ticketId: string; disabled?: boolean }) {
  const t = useTranslations("support.attachments");
  const tErr = useTranslations("support.errors");
  const { toast } = useToast();
  const input = useRef<HTMLInputElement>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function upload(file: File) {
    setError(null);
    const problem = attachmentProblem(file);
    if (problem) return setError(problem === "type" ? t("wrongType") : t("tooLarge"));
    setBusy(true);
    try {
      const created = await createAttachmentAction({
        ticketId,
        mime: file.type as (typeof ATTACHMENT_MIMES)[number],
        size: file.size,
        name: file.name.slice(0, 200),
      });
      if (!created.ok || !created.data) return setError(tErr(created.ok ? "generic" : created.error));
      const headers: Record<string, string> = { "content-type": file.type, "x-upsert": "false" };
      const key = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
      if (key) headers.apikey = key;
      const res = await fetch(created.data.uploadUrl, { method: "PUT", headers, body: file }).catch(() => null);
      if (!res?.ok) return setError(t("failed"));
      const done = await finishAttachmentAction(created.data.id);
      if (!done.ok) return setError(tErr(done.error));
      toast({ title: t("uploaded"), tone: "success" });
    } finally {
      setBusy(false);
      if (input.current) input.current.value = "";
    }
  }

  return (
    <div className="flex flex-col gap-2">
      <input
        ref={input}
        type="file"
        accept={ATTACHMENT_MIMES.join(",")}
        className="sr-only"
        tabIndex={-1}
        aria-hidden
        onChange={(e) => {
          const file = e.target.files?.[0];
          if (file) void upload(file);
        }}
      />
      <Button
        type="button"
        variant="secondary"
        size="sm"
        loading={busy}
        disabled={disabled}
        className="self-start"
        onClick={() => input.current?.click()}
      >
        <Paperclip aria-hidden />
        {t("add")}
      </Button>
      <p className="text-caption text-muted">{t("hint")}</p>
      {error ? (
        <p role="alert" className="text-small text-danger">
          {error}
        </p>
      ) : null}
    </div>
  );
}

export function CloseTicketButton({ ticketId }: { ticketId: string }) {
  const t = useTranslations("support.thread");
  const tc = useTranslations("common");
  const { run, pending } = useSupportAction();
  return (
    <ConfirmDialog
      trigger={
        <Button type="button" variant="secondary" size="sm" disabled={pending}>
          {t("markResolved")}
        </Button>
      }
      title={t("markResolvedTitle")}
      description={t("markResolvedText")}
      confirmLabel={t("markResolved")}
      cancelLabel={tc("cancel")}
      tone="accent"
      onConfirm={() => run(() => closeMyTicketAction(ticketId), { success: t("resolvedDone") })}
    />
  );
}

/** Bearbeitung durch Support: Status, Priorität, Zuständigkeit (protokolliert). */
export function StaffControls({
  ticketId,
  status,
  priority,
  assigneeId,
  staff,
}: {
  ticketId: string;
  status: TicketStatus;
  priority: Priority;
  assigneeId: string | null;
  staff: { id: string; name: string }[];
}) {
  const t = useTranslations("support.staff");
  const ts = useTranslations("support.statuses");
  const tp = useTranslations("support.priorities");
  const { run, pending } = useSupportAction();
  const [s, setS] = useState(status);
  const [p, setP] = useState(priority);
  const [a, setA] = useState(assigneeId ?? "");
  return (
    <form
      noValidate
      className="flex flex-col gap-3"
      onSubmit={(e) => {
        e.preventDefault();
        run(() => updateTicketAction({ ticketId, status: s, priority: p, assigneeId: a || null }), {
          success: t("saved"),
        });
      }}
    >
      <SelectField
        label={t("status")}
        value={s}
        onChange={(v) => setS(v as TicketStatus)}
        options={TICKET_STATUSES.map((x) => ({ value: x, label: ts(x) }))}
      />
      <SelectField
        label={t("priority")}
        value={p}
        onChange={(v) => setP(v as Priority)}
        options={PRIORITIES.map((x) => ({ value: x, label: tp(x) }))}
      />
      <SelectField
        label={t("assignee")}
        value={a}
        onChange={setA}
        options={[{ value: "", label: t("unassigned") }, ...staff.map((x) => ({ value: x.id, label: x.name || "–" }))]}
      />
      <Button type="submit" variant="primary" loading={pending} className="self-start">
        {t("save")}
      </Button>
    </form>
  );
}
