"use client";

import { useTransition } from "react";
import { useTranslations } from "next-intl";
import { ShieldCheck } from "lucide-react";
import { Link } from "@/i18n/navigation";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { useToast } from "@/components/ui/toast";
import { acceptRulesAction } from "../actions";
import { RULE_KEYS } from "../schemas";

/** Kurzfassung der Community-Regeln mit Bestätigung (Pflicht vor dem ersten Beitrag/der ersten Nachricht). */
export function RulesGate() {
  const t = useTranslations("community.rules");
  const tErr = useTranslations("community.errors");
  const tc = useTranslations("common");
  const { toast } = useToast();
  const [pending, startTransition] = useTransition();
  return (
    <Card className="flex flex-col gap-4 border-accent/40">
      <div className="flex items-center gap-3">
        <ShieldCheck aria-hidden className="size-7 text-foreground" />
        <h2 className="text-h3">{t("gateTitle")}</h2>
      </div>
      <p className="text-body">{t("gateText")}</p>
      <ul className="flex list-disc flex-col gap-1.5 pl-5 text-small text-foreground">
        {RULE_KEYS.map((k) => (
          <li key={k}>{t(`short.${k}`)}</li>
        ))}
      </ul>
      <div className="flex flex-wrap gap-2">
        <Button
          variant="accent"
          loading={pending}
          loadingLabel={tc("loading")}
          onClick={() =>
            startTransition(async () => {
              const result = await acceptRulesAction();
              if (!result.ok) toast({ tone: "error", title: tErr(result.error) });
              else toast({ tone: "success", title: t("accepted") });
            })
          }
        >
          {t("accept")}
        </Button>
        <Button variant="secondary" asChild>
          <Link href="/community/rules">{t("readAll")}</Link>
        </Button>
      </div>
    </Card>
  );
}
