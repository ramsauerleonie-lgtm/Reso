"use client";

import { useState, useTransition } from "react";
import { useFormatter, useTranslations } from "next-intl";
import { DropdownMenu } from "radix-ui";
import {
  Bookmark,
  Clock,
  Ellipsis,
  EyeOff,
  Flag,
  MessageCircle,
  Pencil,
  Pin,
  ShieldAlert,
  Trash2,
  UserX,
} from "lucide-react";
import { Link, useRouter } from "@/i18n/navigation";
import { Badge } from "@/components/ui/badge";
import { Card } from "@/components/ui/card";
import { ConfirmDialog } from "@/components/ui/dialog";
import { useToast } from "@/components/ui/toast";
import { cn } from "@/lib/utils";
import {
  blockUserAction,
  deletePostAction,
  hidePostAction,
  moderateAction,
  setReactionAction,
  toggleSaveAction,
  votePollAction,
  type CommunityError,
} from "../actions";
import type { Post } from "../queries";
import { REACTIONS, type Reaction } from "../schemas";
import { AuthorLine, PlainText, REACTION_ICONS } from "./community-ui";
import { ReportDialog } from "./report-dialog";

type PostCardProps = {
  post: Post;
  categoryLabel: string;
  /** Erwachsene in Schülerräumen als Lehrkraft kennzeichnen. */
  studentSpace: boolean;
  canModerate: boolean;
  /** Auf der Detailseite: kein Link zum Beitrag. */
  detail?: boolean;
  groupLabel?: string;
};

const menuItem = cn(
  "flex min-h-11 cursor-pointer items-center gap-3 rounded-sm px-3 text-small text-foreground outline-none",
  "data-[highlighted]:bg-surface-muted [&_svg]:size-4",
);

export function PostCard({ post, categoryLabel, studentSpace, canModerate, detail, groupLabel }: PostCardProps) {
  const t = useTranslations("community.post");
  const tErr = useTranslations("community.errors");
  const tc = useTranslations("common");
  const { toast } = useToast();
  const router = useRouter();
  const [reportOpen, setReportOpen] = useState(false);
  const [confirm, setConfirm] = useState<null | "delete" | "block" | "hide" | "remove">(null);
  const [pending, startTransition] = useTransition();

  const fail = (error: CommunityError) => toast({ tone: "error", title: tErr(error) });
  const act = (fn: () => Promise<{ ok: boolean; error?: CommunityError }>, success?: string) =>
    startTransition(async () => {
      const result = await fn();
      if (!result.ok) fail(result.error ?? "generic");
      else if (success) toast({ tone: "success", title: success });
    });

  const href = `/community/${post.groupId}/posts/${post.id}`;
  const published = post.status === "published";

  return (
    <Card className={cn("flex flex-col gap-3", post.pinned && "border-accent/40")} aria-busy={pending || undefined}>
      <div className="flex items-start gap-2">
        <div className="flex min-w-0 flex-1 flex-col gap-1.5">
          <div className="flex flex-wrap items-center gap-2">
            <Badge tone="outline">{categoryLabel}</Badge>
            {groupLabel ? <Badge tone="neutral">{groupLabel}</Badge> : null}
            {post.pinned ? (
              <Badge tone="info">
                <Pin aria-hidden />
                {t("pinned")}
              </Badge>
            ) : null}
            {post.status === "pending" ? (
              <Badge tone="next">
                <Clock aria-hidden />
                {t("pending")}
              </Badge>
            ) : null}
          </div>
          <AuthorLine
            name={post.authorName}
            anonymous={post.anonymous}
            mine={post.mine}
            adultInStudentSpace={studentSpace && post.authorKind === "adult"}
            createdAt={post.createdAt}
            edited={post.edited}
          />
        </div>
        <DropdownMenu.Root>
          <DropdownMenu.Trigger
            aria-label={t("more")}
            className="-mt-1 -mr-2 grid size-11 shrink-0 place-items-center rounded-full text-foreground hover:bg-surface-muted focus-visible:outline-2 focus-visible:outline-ring"
          >
            <Ellipsis aria-hidden className="size-5" />
          </DropdownMenu.Trigger>
          <DropdownMenu.Portal>
            <DropdownMenu.Content
              align="end"
              sideOffset={4}
              className="z-50 min-w-56 rounded-md border border-border bg-surface p-1 shadow-raised"
            >
              {post.mine ? (
                <>
                  <DropdownMenu.Item className={menuItem} onSelect={() => router.push(`${href}/edit`)}>
                    <Pencil aria-hidden />
                    {t("edit")}
                  </DropdownMenu.Item>
                  <DropdownMenu.Item className={cn(menuItem, "text-danger")} onSelect={() => setConfirm("delete")}>
                    <Trash2 aria-hidden />
                    {t("delete")}
                  </DropdownMenu.Item>
                </>
              ) : (
                <>
                  {published ? (
                    <DropdownMenu.Item className={menuItem} onSelect={() => setReportOpen(true)}>
                      <Flag aria-hidden />
                      {t("report")}
                    </DropdownMenu.Item>
                  ) : null}
                  {published ? (
                    <DropdownMenu.Item className={menuItem} onSelect={() => setConfirm("hide")}>
                      <EyeOff aria-hidden />
                      {t("hideForMe")}
                    </DropdownMenu.Item>
                  ) : null}
                  {post.authorId ? (
                    <DropdownMenu.Item className={menuItem} onSelect={() => setConfirm("block")}>
                      <UserX aria-hidden />
                      {t("block")}
                    </DropdownMenu.Item>
                  ) : null}
                </>
              )}
              {canModerate && published ? (
                <>
                  <DropdownMenu.Separator className="my-1 h-px bg-border" />
                  <DropdownMenu.Label className="px-3 py-1.5 text-caption text-muted">
                    {t("moderation")}
                  </DropdownMenu.Label>
                  <DropdownMenu.Item
                    className={menuItem}
                    onSelect={() =>
                      act(
                        () => moderateAction({ type: "post", id: post.id, action: post.pinned ? "unpin" : "pin" }),
                        post.pinned ? t("unpinned") : t("pinnedDone"),
                      )
                    }
                  >
                    <Pin aria-hidden />
                    {post.pinned ? t("unpin") : t("pin")}
                  </DropdownMenu.Item>
                  {!post.mine ? (
                    <DropdownMenu.Item className={cn(menuItem, "text-danger")} onSelect={() => setConfirm("remove")}>
                      <ShieldAlert aria-hidden />
                      {t("modHide")}
                    </DropdownMenu.Item>
                  ) : null}
                </>
              ) : null}
            </DropdownMenu.Content>
          </DropdownMenu.Portal>
        </DropdownMenu.Root>
      </div>

      {detail ? (
        <PlainText text={post.body} />
      ) : (
        <Link href={href} className="rounded-sm focus-visible:outline-2 focus-visible:outline-ring">
          <PlainText
            text={post.body}
            className="line-clamp-6 text-base break-words whitespace-pre-wrap text-foreground"
          />
        </Link>
      )}

      {post.poll ? <PollView postId={post.id} poll={post.poll} disabled={!published} /> : null}

      {published ? (
        <div className="flex flex-wrap items-center gap-1 border-t border-border pt-2">
          <ReactionBar postId={post.id} reactions={post.reactions} mine={post.myReaction} />
          <div className="ml-auto flex items-center gap-1">
            {!detail ? (
              <Link
                href={href}
                className="inline-flex h-11 items-center gap-1.5 rounded-full px-3 text-small text-foreground hover:bg-surface-muted"
              >
                <MessageCircle aria-hidden className="size-5" />
                <span className="tabular">{post.commentCount}</span>
                <span className="sr-only">{t("comments", { count: post.commentCount })}</span>
              </Link>
            ) : null}
            <button
              type="button"
              aria-pressed={post.saved}
              aria-label={post.saved ? t("unsave") : t("save")}
              onClick={() => act(() => toggleSaveAction(post.id))}
              className="grid size-11 place-items-center rounded-full text-foreground hover:bg-surface-muted focus-visible:outline-2 focus-visible:outline-ring"
            >
              <Bookmark aria-hidden className="size-5" fill={post.saved ? "currentColor" : "none"} />
            </button>
          </div>
        </div>
      ) : (
        <p className="text-small text-body">{t("pendingText")}</p>
      )}

      <ReportDialog open={reportOpen} onOpenChange={setReportOpen} target={{ type: "post", id: post.id }} />
      <ConfirmDialog
        trigger={<span hidden />}
        open={confirm !== null}
        onOpenChange={(o) => !o && setConfirm(null)}
        title={confirm ? t(`confirm.${confirm}.title`) : ""}
        description={confirm ? t(`confirm.${confirm}.text`) : ""}
        confirmLabel={confirm ? t(`confirm.${confirm}.action`) : ""}
        cancelLabel={tc("cancel")}
        onConfirm={() => {
          const kind = confirm;
          setConfirm(null);
          if (kind === "delete")
            act(async () => {
              const r = await deletePostAction(post.id);
              if (r.ok && detail) router.replace(`/community/${post.groupId}`);
              return r;
            }, t("deleted"));
          if (kind === "hide") act(() => hidePostAction(post.id), t("hidden"));
          if (kind === "block" && post.authorId) act(() => blockUserAction(post.authorId!), t("blocked"));
          if (kind === "remove")
            act(() => moderateAction({ type: "post", id: post.id, action: "hide" }), t("modHidden"));
        }}
      />
    </Card>
  );
}

/** Wertschätzende Reaktionen, nur Summen (wer reagiert hat, ist nicht sichtbar). */
function ReactionBar({
  postId,
  reactions,
  mine,
}: {
  postId: string;
  reactions: Partial<Record<Reaction, number>>;
  mine: Reaction | null;
}) {
  const t = useTranslations("community.reactions");
  const tErr = useTranslations("community.errors");
  const { toast } = useToast();
  const [pending, startTransition] = useTransition();
  return (
    <div role="group" aria-label={t("label")} className="flex flex-wrap gap-1">
      {REACTIONS.map((kind) => {
        const Icon = REACTION_ICONS[kind];
        const active = mine === kind;
        const count = reactions[kind] ?? 0;
        return (
          <button
            key={kind}
            type="button"
            disabled={pending}
            aria-pressed={active}
            aria-label={t("button", { label: t(kind), count })}
            onClick={() =>
              startTransition(async () => {
                const result = await setReactionAction(postId, active ? null : kind);
                if (!result.ok) toast({ tone: "error", title: tErr(result.error) });
              })
            }
            className={cn(
              "inline-flex h-11 min-w-11 items-center justify-center gap-1 rounded-full px-2.5 text-small transition-colors",
              "focus-visible:outline-2 focus-visible:outline-ring",
              active ? "bg-surface-selected font-semibold text-foreground" : "text-foreground hover:bg-surface-muted",
            )}
          >
            <Icon aria-hidden className="size-5" fill={active ? "currentColor" : "none"} />
            {count ? <span className="tabular">{count}</span> : null}
          </button>
        );
      })}
    </div>
  );
}

function PollView({ postId, poll, disabled }: { postId: string; poll: NonNullable<Post["poll"]>; disabled: boolean }) {
  const t = useTranslations("community.poll");
  const tErr = useTranslations("community.errors");
  const format = useFormatter();
  const { toast } = useToast();
  const [pending, startTransition] = useTransition();
  const total = poll.counts.reduce((a, b) => a + b, 0);
  const showResults = poll.myVote !== null || poll.closed;
  return (
    <fieldset className="flex flex-col gap-2 rounded-md border border-border p-3" disabled={disabled || pending}>
      <legend className="px-1 text-small font-semibold text-foreground">{poll.question}</legend>
      {poll.options.map((option, i) => {
        const index = i + 1;
        const count = poll.counts[i] ?? 0;
        const share = total ? Math.round((count / total) * 100) : 0;
        const chosen = poll.myVote === index;
        return (
          <button
            key={option}
            type="button"
            aria-pressed={chosen}
            disabled={poll.closed}
            onClick={() =>
              startTransition(async () => {
                const result = await votePollAction(postId, index);
                if (!result.ok) toast({ tone: "error", title: tErr(result.error) });
              })
            }
            className={cn(
              "relative flex min-h-11 items-center gap-3 overflow-hidden rounded-sm border px-3 text-left text-small",
              "focus-visible:outline-2 focus-visible:outline-ring disabled:cursor-default",
              chosen ? "border-accent font-semibold" : "border-border hover:border-border-strong",
            )}
          >
            {showResults ? (
              <span
                aria-hidden
                className="absolute inset-y-0 left-0 bg-surface-selected"
                style={{ width: `${share}%` }}
              />
            ) : null}
            <span className="relative flex-1 text-foreground">{option}</span>
            {showResults ? (
              <span className="tabular relative text-foreground">
                {share} %<span className="sr-only"> ({t("votes", { count })})</span>
              </span>
            ) : null}
          </button>
        );
      })}
      <p className="text-caption text-muted">
        {t("total", { count: total })}
        {poll.closesAt
          ? ` · ${poll.closed ? t("closed") : t("closesAt", { date: format.dateTime(new Date(poll.closesAt), { dateStyle: "medium" }) })}`
          : null}
        {!showResults ? ` · ${t("resultsAfterVote")}` : null}
      </p>
    </fieldset>
  );
}
