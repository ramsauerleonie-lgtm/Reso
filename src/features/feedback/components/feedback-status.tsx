"use client";

import { useTransition } from "react";
import { useTranslations } from "next-intl";
import { SelectField } from "@/components/ui/select-field";
import { useToast } from "@/components/ui/toast";
import { setFeedbackStatusAction } from "../actions";
import { FEEDBACK_STATUSES, type FeedbackStatus } from "../schemas";

export function FeedbackStatusSelect({ id, status }: { id: string; status: FeedbackStatus }) {
  const t = useTranslations("feedback.inbox");
  const tErr = useTranslations("feedback.errors");
  const { toast } = useToast();
  const [pending, startTransition] = useTransition();
  return (
    <SelectField
      label={t("status")}
      className={pending ? "w-40 opacity-60" : "w-40"}
      value={status}
      onChange={(v) =>
        startTransition(async () => {
          const r = await setFeedbackStatusAction(id, v);
          if (!r.ok) toast({ title: tErr(r.error), tone: "error" });
        })
      }
      options={FEEDBACK_STATUSES.map((s) => ({ value: s, label: t(`statuses.${s}`) }))}
    />
  );
}
