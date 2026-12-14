import { Suspense } from "react";
import { getFormatter, getLocale, getTranslations } from "next-intl/server";
import { MessageSquareText, Star } from "lucide-react";
import { Link } from "@/i18n/navigation";
import { PageSkeleton } from "@/components/layout/page-skeleton";
import { Badge } from "@/components/ui/badge";
import { Card } from "@/components/ui/card";
import { EmptyState } from "@/components/ui/empty-state";
import { PageHeader } from "@/features/app/components/page-header";
import { NoPermission } from "@/features/admin/components/no-permission";
import { getMyPermissions } from "@/features/admin/queries";
import { FeedbackStatusSelect } from "@/features/feedback/components/feedback-status";
import { getFeedbackInbox, type FeedbackItem } from "@/features/feedback/queries";
import {
  FEEDBACK_STATUSES,
  FEEDBACK_TARGETS,
  type FeedbackStatus,
  type FeedbackTarget,
} from "@/features/feedback/schemas";
import { appUser } from "@/lib/auth/session";
import { cn } from "@/lib/utils";

type Props = PageProps<"/[locale]/admin/feedback">;

export default async function AdminFeedbackPage({ searchParams }: Props) {
  const t = await getTranslations("common");
  return (
    <Suspense fallback={<PageSkeleton label={t("loading")} />}>
      <AdminFeedback searchParams={searchParams} />
    </Suspense>
  );
}

const pill = (active: boolean) =>
  cn(
    "inline-flex min-h-11 items-center rounded-full border px-4 text-small font-medium",
    "focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-ring",
    active
      ? "border-accent bg-accent text-accent-foreground"
      : "border-border-input bg-surface text-foreground hover:border-accent",
  );

/** Feedback-Postfach: ohne Namen (Rolle, Bewertung, Text), gruppiert nach Programm. Keine Antworten. */
async function AdminFeedback({ searchParams }: Pick<Props, "searchParams">) {
  await appUser();
  const t = await getTranslations("feedback.inbox");
  if (!(await getMyPermissions()).has("feedback.read")) {
    return (
      <>
        <PageHeader title={t("title")} />
        <NoPermission />
      </>
    );
  }
  const sp = await searchParams;
  const status = (FEEDBACK_STATUSES as readonly string[]).includes(String(sp.status))
    ? (sp.status as FeedbackStatus)
    : sp.status === "all"
      ? null
      : "new";
  const target = (FEEDBACK_TARGETS as readonly string[]).includes(String(sp.target))
    ? (sp.target as FeedbackTarget)
    : null;
  const locale = await getLocale();
  const format = await getFormatter();
  const tf = await getTranslations("feedback");
  const items = await getFeedbackInbox(status, target, locale);
  const groups = new Map<string, FeedbackItem[]>();
  for (const f of items) {
    const key = f.targetType === "app" ? t("appGroup") : (f.programTitle ?? t("unknownProgram"));
    groups.set(key, [...(groups.get(key) ?? []), f]);
  }
  const href = (s: string | null, tg: string | null) => {
    const q = new URLSearchParams();
    if (s && s !== "new") q.set("status", s);
    if (tg) q.set("target", tg);
    const qs = q.toString();
    return qs ? `/admin/feedback?${qs}` : "/admin/feedback";
  };
  return (
    <>
      <PageHeader title={t("title")} description={t("intro")} />
      <div className="flex flex-col gap-3">
        <nav aria-label={t("statusFilter")} className="flex flex-wrap gap-2">
          {[...FEEDBACK_STATUSES, "all"].map((s) => (
            <Link
              key={s}
              href={href(s, target)}
              aria-current={(status ?? "all") === s ? "page" : undefined}
              className={pill((status ?? "all") === s)}
            >
              {s === "all" ? t("all") : t(`statuses.${s}`)}
            </Link>
          ))}
        </nav>
        <nav aria-label={t("targetFilter")} className="flex flex-wrap gap-2">
          {[null, ...FEEDBACK_TARGETS].map((tg) => (
            <Link
              key={tg ?? "any"}
              href={href(status ?? "all", tg)}
              aria-current={target === tg ? "page" : undefined}
              className={pill(target === tg)}
            >
              {tg ? t(`targets.${tg}`) : t("allTargets")}
            </Link>
          ))}
        </nav>
      </div>
      <div className="mt-6 flex flex-col gap-8">
        {items.length === 0 ? (
          <EmptyState icon={<MessageSquareText />} title={t("emptyTitle")} description={t("emptyText")} />
        ) : (
          [...groups.entries()].map(([group, list]) => (
            <section key={group} className="flex flex-col gap-3" aria-label={group}>
              <h2 className="text-h3">{group}</h2>
              <ul className="flex flex-col gap-3">
                {list.map((f) => (
                  <li key={f.id}>
                    <Card className="flex flex-col gap-3">
                      <div className="flex flex-wrap items-center gap-2 text-caption text-muted">
                        <Badge tone="outline">{t(`targets.${f.targetType}`)}</Badge>
                        {f.targetTitle ? <span className="text-small text-foreground">{f.targetTitle}</span> : null}
                        <Badge tone={f.kind === "suggestion" ? "info" : "neutral"}>{tf(`kinds.${f.kind}`)}</Badge>
                        {f.isDemo ? <Badge tone="outline">{t("demo")}</Badge> : null}
                      </div>
                      {f.rating ? (
                        <p className="flex items-center gap-1 text-small text-foreground">
                          <Star aria-hidden className="size-4" />
                          {t("rating", { value: f.rating })}
                        </p>
                      ) : null}
                      {f.body ? <p className="whitespace-pre-line text-body">{f.body}</p> : null}
                      <div className="flex flex-wrap items-end justify-between gap-3">
                        <p className="text-caption text-muted">
                          {t("meta", {
                            role: t(`roles.${f.authorRole}`),
                            date: format.dateTime(new Date(`${f.createdOn}T12:00:00Z`), {
                              dateStyle: "medium",
                              timeZone: "UTC",
                            }),
                          })}
                        </p>
                        <FeedbackStatusSelect id={f.id} status={f.status} />
                      </div>
                    </Card>
                  </li>
                ))}
              </ul>
            </section>
          ))
        )}
      </div>
      <p className="mt-6 max-w-2xl text-small text-muted">{t("privacyNote")}</p>
    </>
  );
}
