"use client";

import { useState, useTransition } from "react";
import { useFormatter, useTranslations } from "next-intl";
import { MessageCircle, UserCheck, UserX } from "lucide-react";
import { useRouter } from "@/i18n/navigation";
import { Avatar } from "@/components/ui/avatar";
import { Button } from "@/components/ui/button";
import { ConfirmDialog } from "@/components/ui/dialog";
import { useToast } from "@/components/ui/toast";
import { blockUserAction, markNoticesReadAction, startDirectAction, unblockUserAction } from "../actions";
import type { Contact } from "../queries";

/** Erlaubte Kontakte für 1:1-Nachrichten (keine offene Personensuche). */
export function ContactList({ contacts }: { contacts: Contact[] }) {
  const t = useTranslations("messages.contacts");
  const tErr = useTranslations("community.errors");
  const { toast } = useToast();
  const router = useRouter();
  const [filter, setFilter] = useState("");
  const [pending, startTransition] = useTransition();
  const [busy, setBusy] = useState<string | null>(null);
  const visible = contacts.filter((c) =>
    `${c.name ?? ""} ${c.context ?? ""}`.toLowerCase().includes(filter.trim().toLowerCase()),
  );
  return (
    <div className="flex flex-col gap-3">
      {contacts.length > 8 ? (
        <label className="flex flex-col gap-1.5 text-small font-medium text-foreground">
          {t("filter")}
          <input
            type="search"
            value={filter}
            onChange={(e) => setFilter(e.target.value)}
            className="h-11 rounded-md border border-border-input bg-surface px-3 text-base"
          />
        </label>
      ) : null}
      <ul className="flex flex-col divide-y divide-border rounded-lg border border-border bg-surface">
        {visible.map((c) => (
          <li key={c.userId} className="flex items-center gap-3 p-3">
            <Avatar name={c.name ?? "?"} size="sm" />
            <div className="min-w-0 flex-1">
              <p className="truncate font-medium text-foreground">{c.name ?? t("unknown")}</p>
              <p className="truncate text-small text-body">
                {t(`relation.${c.relation}`)}
                {c.context ? ` · ${c.context}` : ""}
              </p>
            </div>
            <Button
              variant="secondary"
              size="sm"
              loading={pending && busy === c.userId}
              disabled={pending}
              onClick={() => {
                setBusy(c.userId);
                startTransition(async () => {
                  const result = await startDirectAction(c.userId);
                  if (result.ok && result.data) router.push(`/messages/${result.data.id}`);
                  else if (!result.ok) toast({ tone: "error", title: tErr(result.error) });
                });
              }}
            >
              <MessageCircle aria-hidden />
              {t("write")}
            </Button>
          </li>
        ))}
      </ul>
    </div>
  );
}

export function MarkNoticesRead() {
  const t = useTranslations("notices");
  const [pending, startTransition] = useTransition();
  return (
    <Button
      variant="secondary"
      size="sm"
      loading={pending}
      onClick={() => startTransition(async () => void (await markNoticesReadAction()))}
    >
      {t("markRead")}
    </Button>
  );
}

export function BlockedList({ blocks }: { blocks: { userId: string; name: string | null; createdAt: string }[] }) {
  const t = useTranslations("community.blocked");
  const tErr = useTranslations("community.errors");
  const tc = useTranslations("common");
  const format = useFormatter();
  const { toast } = useToast();
  if (blocks.length === 0) return <p className="text-small text-body">{t("empty")}</p>;
  return (
    <ul className="flex flex-col gap-2">
      {blocks.map((b) => (
        <li key={b.userId} className="flex items-center gap-3 rounded-md border border-border p-3">
          <div className="min-w-0 flex-1">
            <p className="font-medium text-foreground">{b.name ?? t("unknown")}</p>
            <p className="text-caption text-muted">
              {t("since", { date: format.dateTime(new Date(b.createdAt), { dateStyle: "medium" }) })}
            </p>
          </div>
          <ConfirmDialog
            tone="accent"
            icon={<UserCheck />}
            trigger={
              <Button variant="secondary" size="sm">
                {t("unblock")}
              </Button>
            }
            title={t("unblockTitle")}
            description={t("unblockText", { name: b.name ?? t("unknown") })}
            confirmLabel={t("unblock")}
            cancelLabel={tc("cancel")}
            onConfirm={async () => {
              const r = await unblockUserAction(b.userId);
              toast(r.ok ? { tone: "success", title: t("unblocked") } : { tone: "error", title: tErr(r.error) });
            }}
          />
        </li>
      ))}
    </ul>
  );
}

/** Kontakt in einer 1:1-Unterhaltung blockieren (Senden in beide Richtungen gesperrt). */
export function BlockContactButton({ userId, name }: { userId: string; name: string | null }) {
  const t = useTranslations("messages.block");
  const tErr = useTranslations("community.errors");
  const tc = useTranslations("common");
  const { toast } = useToast();
  return (
    <ConfirmDialog
      icon={<UserX />}
      trigger={
        <Button variant="secondary" size="sm">
          <UserX aria-hidden />
          {t("action")}
        </Button>
      }
      title={t("title", { name: name ?? "" })}
      description={t("text")}
      confirmLabel={t("action")}
      cancelLabel={tc("cancel")}
      onConfirm={async () => {
        const r = await blockUserAction(userId);
        toast(r.ok ? { tone: "success", title: t("done") } : { tone: "error", title: tErr(r.error) });
      }}
    />
  );
}
