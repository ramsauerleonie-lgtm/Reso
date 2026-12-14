"use client";

import { useTransition } from "react";
import { useTranslations } from "next-intl";
import { Button } from "@/components/ui/button";
import { useToast } from "@/components/ui/toast";
import { claimPurchasesAction } from "../actions";

export function ClaimPurchasesButton() {
  const t = useTranslations("integrations.connection");
  const tErr = useTranslations("integrations.errors");
  const { toast } = useToast();
  const [pending, startTransition] = useTransition();
  return (
    <Button
      variant="secondary"
      size="sm"
      loading={pending}
      onClick={() =>
        startTransition(async () => {
          const r = await claimPurchasesAction();
          if (!r.ok) toast({ title: tErr(r.error), tone: "error" });
          else toast({ title: t("claimed", { count: r.data?.count ?? 0 }), tone: "success" });
        })
      }
    >
      {t("claim")}
    </Button>
  );
}
