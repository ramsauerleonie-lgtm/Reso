"use client";

import { useRef, useState, useTransition } from "react";
import { useLocale, useTranslations } from "next-intl";
import { Bot, LifeBuoy, Send, Trash2, UserRound } from "lucide-react";
import { Link } from "@/i18n/navigation";
import { Button } from "@/components/ui/button";
import { TextAreaField } from "@/components/ui/field";
import { useToast } from "@/components/ui/toast";
import { CHAT_LIMITS, type ChatTurn } from "@/lib/ai/types";
import { askAssistantAction } from "../actions";

/** Chat ohne Speicherung: der Verlauf existiert nur in diesem Tab und verschwindet beim Verlassen. */
export function AssistantChat() {
  const t = useTranslations("assistant");
  const tErr = useTranslations("assistant.errors");
  const locale = useLocale();
  const { toast } = useToast();
  const [turns, setTurns] = useState<ChatTurn[]>([]);
  const [draft, setDraft] = useState("");
  const [pending, startTransition] = useTransition();
  const listRef = useRef<HTMLOListElement>(null);
  const full = turns.length >= CHAT_LIMITS.turns - 1;

  const send = () => {
    const text = draft.trim();
    if (!text || pending || full) return;
    const next: ChatTurn[] = [...turns, { role: "user", content: text }];
    setTurns(next);
    setDraft("");
    startTransition(async () => {
      const r = await askAssistantAction(next, locale);
      if (r.ok) {
        setTurns([...next, { role: "assistant", content: r.text }]);
      } else {
        // Frage zurück ins Eingabefeld, damit nichts verloren geht.
        setTurns(turns);
        setDraft(text);
        toast({ title: tErr(r.error), tone: "error" });
      }
      requestAnimationFrame(() => listRef.current?.lastElementChild?.scrollIntoView({ block: "nearest" }));
    });
  };

  return (
    <div className="flex flex-col gap-4">
      <div className="flex items-start gap-3 rounded-lg border border-border bg-surface-muted p-4 text-small text-foreground">
        <LifeBuoy aria-hidden className="mt-0.5 size-5 shrink-0" />
        <div className="flex flex-col gap-1">
          <p>{t("disclaimer")}</p>
          <p>
            {t("crisis")}{" "}
            <Link href="/help" className="underline underline-offset-4">
              {t("helpLink")}
            </Link>
          </p>
        </div>
      </div>
      {turns.length > 0 ? (
        <ol ref={listRef} className="flex flex-col gap-3" aria-live="polite" aria-label={t("conversation")}>
          {turns.map((turn, i) => (
            <li
              key={i}
              className={
                turn.role === "user"
                  ? "ml-8 flex gap-2 rounded-lg border border-border bg-surface-selected p-3"
                  : "mr-8 flex gap-2 rounded-lg border border-border bg-surface p-3"
              }
            >
              {turn.role === "user" ? (
                <UserRound aria-hidden className="mt-0.5 size-5 shrink-0 text-foreground" />
              ) : (
                <Bot aria-hidden className="mt-0.5 size-5 shrink-0 text-foreground" />
              )}
              <div className="flex min-w-0 flex-col gap-1">
                <span className="sr-only">{turn.role === "user" ? t("you") : t("assistant")}: </span>
                <p className="text-small break-words whitespace-pre-line text-foreground">{turn.content}</p>
              </div>
            </li>
          ))}
          {pending ? (
            <li className="mr-8 rounded-lg border border-border bg-surface p-3 text-small text-muted" role="status">
              {t("thinking")}
            </li>
          ) : null}
        </ol>
      ) : (
        <p className="text-small text-body">{t("empty")}</p>
      )}
      {full ? <p className="text-small text-foreground">{t("full")}</p> : null}
      <form
        noValidate
        className="flex flex-col gap-2"
        onSubmit={(e) => {
          e.preventDefault();
          send();
        }}
      >
        <TextAreaField
          label={t("question")}
          hint={t("questionHint")}
          value={draft}
          maxLength={CHAT_LIMITS.chars}
          rows={3}
          disabled={full}
          onChange={(e) => setDraft(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === "Enter" && (e.metaKey || e.ctrlKey)) {
              e.preventDefault();
              send();
            }
          }}
        />
        <div className="flex flex-wrap gap-2">
          <Button type="submit" loading={pending} disabled={!draft.trim() || full}>
            <Send aria-hidden />
            {t("send")}
          </Button>
          {turns.length > 0 ? (
            <Button type="button" variant="secondary" onClick={() => setTurns([])} disabled={pending}>
              <Trash2 aria-hidden />
              {t("clear")}
            </Button>
          ) : null}
        </div>
      </form>
    </div>
  );
}
