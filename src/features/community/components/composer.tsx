"use client";

import { useState, useTransition } from "react";
import { useTranslations } from "next-intl";
import { ChartBar, Plus, Send, X } from "lucide-react";
import { useRouter } from "@/i18n/navigation";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { TextAreaField, TextField } from "@/components/ui/field";
import { ChipGroup } from "@/components/ui/segmented";
import { Switch } from "@/components/ui/switch";
import { useToast } from "@/components/ui/toast";
import { createPostAction, updatePostAction, type CommunityError } from "../actions";
import type { Category } from "../queries";
import { LIMITS } from "../schemas";

/** Neuer Beitrag: Kategorie, Text, optional anonym, optional Umfrage. Nur Text (Bilder folgen mit Medienprüfung). */
export function Composer({
  groupId,
  categories,
  allowAnonymous,
  preModerated,
}: {
  groupId: string;
  categories: Category[];
  allowAnonymous: boolean;
  preModerated: boolean;
}) {
  const t = useTranslations("community.composer");
  const tErr = useTranslations("community.errors");
  const tc = useTranslations("common");
  const { toast } = useToast();
  const [category, setCategory] = useState(categories[0]?.key ?? "exchange");
  const [body, setBody] = useState("");
  const [anonymous, setAnonymous] = useState(false);
  const [pollOpen, setPollOpen] = useState(false);
  const [question, setQuestion] = useState("");
  const [options, setOptions] = useState(["", ""]);
  const [days, setDays] = useState("7");
  const [error, setError] = useState<CommunityError | null>(null);
  const [pending, startTransition] = useTransition();

  const reset = () => {
    setBody("");
    setAnonymous(false);
    setPollOpen(false);
    setQuestion("");
    setOptions(["", ""]);
  };

  return (
    <Card className="flex flex-col gap-4">
      <h2 className="text-h3">{t("title")}</h2>
      <form
        className="flex flex-col gap-4"
        onSubmit={(e) => {
          e.preventDefault();
          setError(null);
          startTransition(async () => {
            const result = await createPostAction({
              groupId,
              category,
              body,
              anonymous,
              poll: pollOpen
                ? { question, options: options.filter((o) => o.trim()), days: days === "0" ? null : Number(days) }
                : null,
            });
            if (!result.ok) {
              setError(result.error);
              return;
            }
            reset();
            toast(
              result.data?.pending
                ? { tone: "info", title: t("sentForReview"), description: t("sentForReviewText") }
                : { tone: "success", title: t("published") },
            );
          });
        }}
      >
        <ChipGroup
          label={t("category")}
          options={categories.map((c) => ({ value: c.key, label: c.label }))}
          value={category}
          onChange={setCategory}
        />
        <TextAreaField
          label={t("bodyLabel")}
          placeholder={t("placeholder")}
          maxLength={LIMITS.post}
          counter
          required
          value={body}
          onChange={(e) => setBody(e.target.value)}
          hint={t("hint")}
        />

        {pollOpen ? (
          <fieldset className="flex flex-col gap-3 rounded-md border border-border p-3">
            <legend className="px-1 text-small font-semibold text-foreground">{t("pollTitle")}</legend>
            <TextField
              label={t("pollQuestion")}
              maxLength={LIMITS.pollQuestion}
              required
              value={question}
              onChange={(e) => setQuestion(e.target.value)}
            />
            {options.map((value, i) => (
              <div key={i} className="flex items-end gap-2">
                <TextField
                  className="flex-1"
                  label={t("pollOption", { n: i + 1 })}
                  maxLength={LIMITS.pollOption}
                  required={i < 2}
                  value={value}
                  onChange={(e) => setOptions((o) => o.map((x, j) => (j === i ? e.target.value : x)))}
                />
                {i >= 2 ? (
                  <Button
                    type="button"
                    variant="ghost"
                    size="icon"
                    aria-label={t("pollRemoveOption", { n: i + 1 })}
                    onClick={() => setOptions((o) => o.filter((_, j) => j !== i))}
                  >
                    <X aria-hidden />
                  </Button>
                ) : null}
              </div>
            ))}
            {options.length < 6 ? (
              <Button
                type="button"
                variant="secondary"
                size="sm"
                className="self-start"
                onClick={() => setOptions((o) => [...o, ""])}
              >
                <Plus aria-hidden />
                {t("pollAddOption")}
              </Button>
            ) : null}
            <label className="flex flex-col gap-1.5 text-small font-medium text-foreground">
              {t("pollDuration")}
              <select
                value={days}
                onChange={(e) => setDays(e.target.value)}
                className="h-11 rounded-md border border-border-input bg-surface px-3 text-base text-foreground"
              >
                {["1", "3", "7", "14", "30", "0"].map((d) => (
                  <option key={d} value={d}>
                    {d === "0" ? t("pollOpenEnded") : t("pollDays", { count: Number(d) })}
                  </option>
                ))}
              </select>
            </label>
            <Button type="button" variant="ghost" size="sm" className="self-start" onClick={() => setPollOpen(false)}>
              {t("pollRemove")}
            </Button>
          </fieldset>
        ) : (
          <Button type="button" variant="secondary" size="sm" className="self-start" onClick={() => setPollOpen(true)}>
            <ChartBar aria-hidden />
            {t("pollAdd")}
          </Button>
        )}

        {allowAnonymous ? (
          <Switch
            label={t("anonymous")}
            description={t("anonymousHint")}
            checked={anonymous}
            onCheckedChange={setAnonymous}
          />
        ) : null}
        {preModerated ? <p className="text-small text-body">{t("preModerated")}</p> : null}
        {error ? (
          <p role="alert" className="text-small text-danger">
            {tErr(error)}
          </p>
        ) : null}
        <Button type="submit" variant="accent" loading={pending} loadingLabel={tc("loading")} className="self-end">
          <Send aria-hidden />
          {t("submit")}
        </Button>
      </form>
    </Card>
  );
}

export function PostEditForm({
  postId,
  groupId,
  categories,
  initialBody,
  initialCategory,
  preModerated,
}: {
  postId: string;
  groupId: string;
  categories: Category[];
  initialBody: string;
  initialCategory: string;
  preModerated: boolean;
}) {
  const t = useTranslations("community.composer");
  const tErr = useTranslations("community.errors");
  const tc = useTranslations("common");
  const router = useRouter();
  const { toast } = useToast();
  const [category, setCategory] = useState(initialCategory);
  const [body, setBody] = useState(initialBody);
  const [error, setError] = useState<CommunityError | null>(null);
  const [pending, startTransition] = useTransition();
  const back = `/community/${groupId}/posts/${postId}`;
  return (
    <form
      className="flex flex-col gap-4"
      onSubmit={(e) => {
        e.preventDefault();
        startTransition(async () => {
          const result = await updatePostAction({ postId, body, category });
          if (!result.ok) {
            setError(result.error);
            return;
          }
          toast(
            result.data?.pending
              ? { tone: "info", title: t("sentForReview") }
              : { tone: "success", title: t("updated") },
          );
          router.push(back);
        });
      }}
    >
      <ChipGroup
        label={t("category")}
        options={categories.map((c) => ({ value: c.key, label: c.label }))}
        value={category}
        onChange={setCategory}
      />
      <TextAreaField
        label={t("bodyLabel")}
        maxLength={LIMITS.post}
        counter
        required
        value={body}
        onChange={(e) => setBody(e.target.value)}
      />
      {preModerated ? <p className="text-small text-body">{t("editPreModerated")}</p> : null}
      {error ? (
        <p role="alert" className="text-small text-danger">
          {tErr(error)}
        </p>
      ) : null}
      <div className="flex justify-end gap-2">
        <Button type="button" variant="secondary" onClick={() => router.push(back)}>
          {tc("cancel")}
        </Button>
        <Button type="submit" variant="accent" loading={pending} loadingLabel={tc("loading")}>
          {tc("save")}
        </Button>
      </div>
    </form>
  );
}
