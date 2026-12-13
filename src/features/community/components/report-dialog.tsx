"use client";

import { useState, useTransition } from "react";
import { useTranslations } from "next-intl";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent } from "@/components/ui/dialog";
import { TextAreaField } from "@/components/ui/field";
import { RadioCardGroup } from "@/components/ui/radio-card";
import { useToast } from "@/components/ui/toast";
import { reportAction } from "../actions";
import { LIMITS, REPORT_REASONS, type ReportReason } from "../schemas";

/** Inhalt melden: Grund + optionaler Hinweis. Die meldende Person bleibt für andere unsichtbar. */
export function ReportDialog({
  open,
  onOpenChange,
  target,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  target: { type: "post" | "comment" | "message"; id: string };
}) {
  const t = useTranslations("community.report");
  const tErr = useTranslations("community.errors");
  const tc = useTranslations("common");
  const { toast } = useToast();
  const [reason, setReason] = useState<ReportReason>("bullying");
  const [note, setNote] = useState("");
  const [pending, startTransition] = useTransition();

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent title={t("title")} description={t("intro")} closeLabel={tc("close")}>
        <form
          className="flex flex-col gap-4"
          onSubmit={(e) => {
            e.preventDefault();
            startTransition(async () => {
              const result = await reportAction({ type: target.type, id: target.id, reason, note });
              if (result.ok) {
                toast({ tone: "success", title: t("sent"), description: t("sentText") });
                setNote("");
                onOpenChange(false);
              } else {
                toast({ tone: "error", title: tErr(result.error) });
              }
            });
          }}
        >
          <RadioCardGroup
            label={t("reasonLabel")}
            value={reason}
            onValueChange={(v) => setReason(v as ReportReason)}
            className="gap-2"
            options={REPORT_REASONS.map((r) => ({ value: r, title: t(`reasons.${r}`) }))}
          />
          <TextAreaField
            label={t("noteLabel")}
            optionalLabel={tc("optional")}
            maxLength={LIMITS.reportNote}
            counter
            value={note}
            onChange={(e) => setNote(e.target.value)}
            hint={t("noteHint")}
          />
          <Button type="submit" variant="accent" block loading={pending} loadingLabel={tc("loading")}>
            {t("submit")}
          </Button>
        </form>
      </DialogContent>
    </Dialog>
  );
}
