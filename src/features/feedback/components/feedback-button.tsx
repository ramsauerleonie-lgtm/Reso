"use client";

import { useState, useTransition } from "react";
import { MessageSquarePlus, Send } from "lucide-react";
import { useTranslations } from "next-intl";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogTrigger } from "@/components/ui/dialog";
import { TextAreaField } from "@/components/ui/field";
import { ScaleRating } from "@/components/ui/scale-rating";
import { Segmented } from "@/components/ui/segmented";
import { useToast } from "@/components/ui/toast";
import { submitFeedbackAction } from "../actions";
import type { FeedbackKind, FeedbackTarget } from "../schemas";

/**
 * Feedback/Verbesserungsvorschlag ohne Namen (nur die Rolle wird gespeichert). Keine Antworten –
 * für Rückfragen gibt es den Support.
 */
export function FeedbackButton({
  targetType,
  targetId = null,
  variant = "ghost",
}: {
  targetType: FeedbackTarget;
  targetId?: string | null;
  variant?: "ghost" | "secondary";
}) {
  const t = useTranslations("feedback");
  const tc = useTranslations("common");
  const tErr = useTranslations("feedback.errors");
  const { toast } = useToast();
  const [open, setOpen] = useState(false);
  const [pending, startTransition] = useTransition();
  const [kind, setKind] = useState<FeedbackKind>("feedback");
  const [rating, setRating] = useState<number | undefined>();
  const [body, setBody] = useState("");
  const [error, setError] = useState<string | null>(null);

  function reset() {
    setKind("feedback");
    setRating(undefined);
    setBody("");
    setError(null);
  }

  return (
    <Dialog
      open={open}
      onOpenChange={(o) => {
        setOpen(o);
        if (!o) reset();
      }}
    >
      <DialogTrigger asChild>
        <Button variant={variant} size="sm">
          <MessageSquarePlus aria-hidden />
          {t(`button.${targetType}`)}
        </Button>
      </DialogTrigger>
      <DialogContent title={t("title")} description={t("text")} closeLabel={tc("close")}>
        <form
          noValidate
          className="flex flex-col gap-4"
          onSubmit={(e) => {
            e.preventDefault();
            if (!rating && !body.trim()) return setError(t("empty"));
            setError(null);
            startTransition(async () => {
              const r = await submitFeedbackAction({ targetType, targetId, kind, rating: rating ?? null, body });
              if (!r.ok) return toast({ title: tErr(r.error), tone: "error" });
              toast({ title: t("thanks"), tone: "success" });
              setOpen(false);
              reset();
            });
          }}
        >
          <Segmented
            label={t("kindLabel")}
            value={kind}
            onChange={(v) => setKind(v as FeedbackKind)}
            options={[
              { value: "feedback", label: t("kinds.feedback") },
              { value: "suggestion", label: t("kinds.suggestion") },
            ]}
          />
          <ScaleRating
            label={t("rating")}
            value={rating}
            onChange={setRating}
            lowLabel={t("ratingLow")}
            highLabel={t("ratingHigh")}
          />
          <TextAreaField
            label={kind === "suggestion" ? t("suggestionBody") : t("body")}
            hint={t("bodyHint")}
            maxLength={2000}
            counter
            value={body}
            onChange={(e) => setBody(e.target.value)}
          />
          {error ? (
            <p role="alert" className="text-small text-danger">
              {error}
            </p>
          ) : null}
          <Button type="submit" variant="accent" loading={pending} className="self-start">
            <Send aria-hidden />
            {t("send")}
          </Button>
        </form>
      </DialogContent>
    </Dialog>
  );
}
