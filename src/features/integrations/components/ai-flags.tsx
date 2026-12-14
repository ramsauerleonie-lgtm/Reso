"use client";

import { useTransition } from "react";
import { useFormatter, useTranslations } from "next-intl";
import { Bot, Check } from "lucide-react";
import { Link } from "@/i18n/navigation";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { useToast } from "@/components/ui/toast";
import { dismissAiFlagAction } from "../actions";
import type { AiFlag } from "../queries";

/** Kategorien als neutrale Hinweise – keine Bewertung der Person, keine automatische Sanktion. */
export function AiFlagBadges({ categories }: { categories: string[] }) {
  const t = useTranslations("integrations.aiFlags");
  if (categories.length === 0) return null;
  return (
    <span className="inline-flex flex-wrap items-center gap-1">
      <Badge tone="next">
        <Bot aria-hidden />
        {t("badge")}
      </Badge>
      {categories.map((c) => (
        <Badge key={c} tone="outline">
          {t(`category.${c}` as never)}
        </Badge>
      ))}
    </span>
  );
}

export function AiFlagList({ flags }: { flags: AiFlag[] }) {
  const t = useTranslations("integrations.aiFlags");
  const tErr = useTranslations("integrations.errors");
  const format = useFormatter();
  const { toast } = useToast();
  const [pending, startTransition] = useTransition();
  return (
    <ul className="flex flex-col gap-3">
      {flags.map((f) => (
        <li key={`${f.type}:${f.id}`}>
          <Card className="flex flex-col gap-3" aria-busy={pending || undefined}>
            <div className="flex flex-wrap items-center gap-2 text-small">
              <Badge tone="outline">{t(`type.${f.type}`)}</Badge>
              <AiFlagBadges categories={f.categories} />
              <span className="text-muted">
                {format.dateTime(new Date(f.flaggedAt), { dateStyle: "medium", timeStyle: "short" })}
              </span>
            </div>
            <p className="rounded-md bg-surface-muted p-3 text-small break-words whitespace-pre-line text-foreground">
              {f.body}
            </p>
            <div className="flex flex-wrap gap-2">
              {f.postId && f.groupId ? (
                <Button variant="secondary" size="sm" asChild>
                  <Link href={`/community/${f.groupId}/posts/${f.postId}`}>{t("open")}</Link>
                </Button>
              ) : null}
              <Button
                variant="secondary"
                size="sm"
                loading={pending}
                onClick={() =>
                  startTransition(async () => {
                    const r = await dismissAiFlagAction(f.type, f.id);
                    toast(r.ok ? { title: t("dismissed"), tone: "success" } : { title: tErr(r.error), tone: "error" });
                  })
                }
              >
                <Check aria-hidden />
                {t("dismiss")}
              </Button>
            </div>
          </Card>
        </li>
      ))}
    </ul>
  );
}
