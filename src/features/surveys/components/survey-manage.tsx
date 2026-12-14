"use client";

import { useTransition } from "react";
import { Lock, Send, Trash2, Undo2 } from "lucide-react";
import { useTranslations } from "next-intl";
import { useRouter } from "@/i18n/navigation";
import { Button } from "@/components/ui/button";
import { ConfirmDialog } from "@/components/ui/dialog";
import { useToast } from "@/components/ui/toast";
import { deleteSurveyAction, setSurveyStatusAction, type SurveyResult } from "../actions";
import type { SurveyStatus } from "../schemas";

/** Veröffentlichen, schließen, wieder öffnen, löschen (Löschen entfernt alle Antworten). */
export function SurveyManagePanel({
  surveyId,
  status,
  hasAnswers,
}: {
  surveyId: string;
  status: SurveyStatus;
  hasAnswers: boolean;
}) {
  const t = useTranslations("surveys.manage");
  const tErr = useTranslations("surveys.errors");
  const router = useRouter();
  const { toast } = useToast();
  const [pending, startTransition] = useTransition();
  function run(action: () => Promise<SurveyResult>, success: string, onDone?: () => void) {
    startTransition(async () => {
      const r = await action();
      if (!r.ok) return toast({ title: tErr(r.error), tone: "error" });
      toast({ title: success, tone: "success" });
      onDone?.();
    });
  }
  return (
    <div className="flex flex-wrap gap-3">
      {status !== "published" ? (
        <Button
          variant="primary"
          loading={pending}
          onClick={() => run(() => setSurveyStatusAction(surveyId, "published"), t("published"))}
        >
          <Send aria-hidden />
          {status === "closed" ? t("reopen") : t("publish")}
        </Button>
      ) : (
        <Button
          variant="secondary"
          loading={pending}
          onClick={() => run(() => setSurveyStatusAction(surveyId, "closed"), t("closed"))}
        >
          <Lock aria-hidden />
          {t("close")}
        </Button>
      )}
      {status !== "draft" && !hasAnswers ? (
        <Button
          variant="secondary"
          loading={pending}
          onClick={() => run(() => setSurveyStatusAction(surveyId, "draft"), t("unpublished"))}
        >
          <Undo2 aria-hidden />
          {t("toDraft")}
        </Button>
      ) : null}
      <ConfirmDialog
        trigger={
          <Button variant="destructive" loading={pending}>
            <Trash2 aria-hidden />
            {t("delete")}
          </Button>
        }
        title={t("deleteTitle")}
        description={hasAnswers ? t("deleteTextAnswers") : t("deleteText")}
        confirmLabel={t("delete")}
        cancelLabel={t("back")}
        onConfirm={() =>
          run(
            () => deleteSurveyAction(surveyId),
            t("deleted"),
            () => router.push("/surveys"),
          )
        }
      />
    </div>
  );
}
