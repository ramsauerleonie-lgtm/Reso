"use client";

import { useCallback, useEffect, useRef, useState, useTransition } from "react";
import { useFormatter, useTranslations } from "next-intl";
import { DropdownMenu } from "radix-ui";
import { Ellipsis, EyeOff, Flag, Send } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { useToast } from "@/components/ui/toast";
import { getSupabaseBrowserClient } from "@/lib/supabase/client";
import { cn } from "@/lib/utils";
import { loadMessagesAction, moderateMessageAction, sendMessageAction, type CommunityError } from "../actions";
import type { ChatMessage } from "../queries";
import { LIMITS } from "../schemas";
import { ReportDialog } from "./report-dialog";

/**
 * Unterhaltung mit Supabase Realtime (RLS-geschützt). Das Realtime-Ereignis dient
 * nur als Signal; die Nachrichten werden über die geprüfte RPC neu geladen
 * (Ausblendungen, Blockierungen). Ohne Realtime: Aktualisieren alle 20 s.
 */
export function ChatView({
  conversationId,
  initialMessages,
  canSend,
  canModerate,
  studentSpace,
}: {
  conversationId: string;
  initialMessages: ChatMessage[];
  canSend: boolean;
  canModerate: boolean;
  studentSpace: boolean;
}) {
  const t = useTranslations("messages.chat");
  const tErr = useTranslations("community.errors");
  const tc = useTranslations("common");
  const format = useFormatter();
  const { toast } = useToast();
  const [messages, setMessages] = useState(initialMessages);
  const [body, setBody] = useState("");
  const [error, setError] = useState<CommunityError | null>(null);
  const [report, setReport] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();
  const listRef = useRef<HTMLOListElement>(null);

  const reload = useCallback(async () => {
    const result = await loadMessagesAction(conversationId);
    if (result.ok && result.data) setMessages(result.data);
  }, [conversationId]);

  useEffect(() => {
    const supabase = getSupabaseBrowserClient();
    const channel = supabase
      ?.channel(`conversation:${conversationId}`)
      .on(
        "postgres_changes",
        { event: "*", schema: "public", table: "messages", filter: `conversation_id=eq.${conversationId}` },
        () => void reload(),
      )
      .subscribe();
    const timer = window.setInterval(() => {
      if (document.visibilityState === "visible") void reload();
    }, 20_000);
    return () => {
      window.clearInterval(timer);
      if (channel) void supabase?.removeChannel(channel);
    };
  }, [conversationId, reload]);

  useEffect(() => {
    const el = listRef.current;
    if (el) el.scrollTop = el.scrollHeight;
  }, [messages.length]);

  const day = (iso: string) => format.dateTime(new Date(iso), { dateStyle: "medium" });

  return (
    <div className="flex flex-col gap-4">
      <ol
        ref={listRef}
        aria-label={t("listLabel")}
        aria-live="polite"
        className="flex max-h-[60dvh] min-h-48 flex-col gap-3 overflow-y-auto rounded-lg border border-border bg-surface-muted/40 p-3"
      >
        {messages.length === 0 ? <li className="m-auto text-small text-body">{t("empty")}</li> : null}
        {messages.map((m, i) => {
          const showDay = i === 0 || day(messages[i - 1]!.createdAt) !== day(m.createdAt);
          return (
            <li key={m.id} className="flex flex-col gap-1">
              {showDay ? (
                <p className="my-1 text-center text-caption text-muted">
                  <time dateTime={m.createdAt}>{day(m.createdAt)}</time>
                </p>
              ) : null}
              <div className={cn("flex items-end gap-1", m.mine ? "justify-end" : "justify-start")}>
                <div
                  className={cn(
                    "max-w-[85%] rounded-lg px-3 py-2",
                    m.mine ? "bg-accent text-accent-foreground" : "border border-border bg-surface text-foreground",
                  )}
                >
                  {!m.mine ? (
                    <p className="flex flex-wrap items-center gap-2 text-caption font-semibold">
                      {m.senderName ?? t("unknown")}
                      {studentSpace && m.senderKind === "adult" ? <Badge tone="info">{t("teacherBadge")}</Badge> : null}
                    </p>
                  ) : null}
                  {m.hidden ? (
                    <p className="text-small italic opacity-80">{t("hidden")}</p>
                  ) : (
                    <p className="text-base break-words whitespace-pre-wrap">{m.body}</p>
                  )}
                  <p className={cn("mt-0.5 text-right text-caption", m.mine ? "opacity-80" : "text-muted")}>
                    <time dateTime={m.createdAt}>{format.dateTime(new Date(m.createdAt), { timeStyle: "short" })}</time>
                  </p>
                </div>
                {!m.mine && (!m.hidden || canModerate) ? (
                  <DropdownMenu.Root>
                    <DropdownMenu.Trigger
                      aria-label={t("more")}
                      className="grid size-11 shrink-0 place-items-center rounded-full text-foreground hover:bg-surface-muted focus-visible:outline-2 focus-visible:outline-ring"
                    >
                      <Ellipsis aria-hidden className="size-5" />
                    </DropdownMenu.Trigger>
                    <DropdownMenu.Portal>
                      <DropdownMenu.Content
                        align="end"
                        className="z-50 min-w-48 rounded-md border border-border bg-surface p-1 shadow-raised"
                      >
                        {!m.hidden ? (
                          <DropdownMenu.Item
                            className="flex min-h-11 cursor-pointer items-center gap-3 rounded-sm px-3 text-small outline-none data-[highlighted]:bg-surface-muted"
                            onSelect={() => setReport(m.id)}
                          >
                            <Flag aria-hidden className="size-4" />
                            {t("report")}
                          </DropdownMenu.Item>
                        ) : null}
                        {canModerate ? (
                          <DropdownMenu.Item
                            className="flex min-h-11 cursor-pointer items-center gap-3 rounded-sm px-3 text-small outline-none data-[highlighted]:bg-surface-muted"
                            onSelect={() =>
                              startTransition(async () => {
                                const r = await moderateMessageAction(m.id, m.hidden ? "restore" : "hide");
                                if (!r.ok) toast({ tone: "error", title: tErr(r.error) });
                                await reload();
                              })
                            }
                          >
                            <EyeOff aria-hidden className="size-4" />
                            {m.hidden ? t("restore") : t("modHide")}
                          </DropdownMenu.Item>
                        ) : null}
                      </DropdownMenu.Content>
                    </DropdownMenu.Portal>
                  </DropdownMenu.Root>
                ) : null}
              </div>
            </li>
          );
        })}
      </ol>

      {canSend ? (
        <form
          className="flex flex-col gap-2"
          onSubmit={(e) => {
            e.preventDefault();
            setError(null);
            startTransition(async () => {
              const result = await sendMessageAction({ conversationId, body });
              if (!result.ok) {
                setError(result.error);
                return;
              }
              setBody("");
              await reload();
            });
          }}
        >
          <label htmlFor="message-body" className="sr-only">
            {t("inputLabel")}
          </label>
          <div className="flex items-end gap-2">
            <textarea
              id="message-body"
              rows={2}
              maxLength={LIMITS.message}
              required
              value={body}
              placeholder={t("placeholder")}
              onChange={(e) => setBody(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === "Enter" && !e.shiftKey && !e.nativeEvent.isComposing) {
                  e.preventDefault();
                  e.currentTarget.form?.requestSubmit();
                }
              }}
              className="min-h-11 flex-1 resize-y rounded-md border border-border-input bg-surface px-3 py-2.5 text-base text-foreground placeholder:text-muted focus-visible:outline-2 focus-visible:outline-ring"
            />
            <Button
              type="submit"
              variant="accent"
              size="icon"
              aria-label={t("send")}
              loading={pending}
              loadingLabel={tc("loading")}
            >
              <Send aria-hidden />
            </Button>
          </div>
          <p className="text-caption text-muted">{t("hint")}</p>
          {error ? (
            <p role="alert" className="text-small text-danger">
              {tErr(error)}
            </p>
          ) : null}
        </form>
      ) : (
        <p className="rounded-md bg-surface-muted p-3 text-small text-body">{t("readOnly")}</p>
      )}
      {report ? (
        <ReportDialog open onOpenChange={(o) => !o && setReport(null)} target={{ type: "message", id: report }} />
      ) : null}
    </div>
  );
}
