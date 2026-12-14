"use client";

import { useState } from "react";
import { Pencil, Plus, Trash2, X } from "lucide-react";
import { useTranslations } from "next-intl";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { ConfirmDialog } from "@/components/ui/dialog";
import { TextField } from "@/components/ui/field";
import { SelectField } from "@/components/ui/select-field";
import { definitionSchemas, EXERCISE_TYPES, type ExerciseType } from "@/features/programs/definitions";
import { deleteEntityAction, reorderAction, saveExerciseAction } from "../actions";
import type { CmsExercise } from "../queries";
import { LOCALES, type CmsLocale } from "../schemas";
import { LocaleTabs, SortableList, useCmsAction } from "./cms-kit";

/** Entwurf einer Übung je Sprache; Auswahl-IDs sind sprachübergreifend gleich. */
export type ExerciseDraft = {
  prompt: string;
  hint: string;
  placeholder: string;
  maxLength: string;
  min: string;
  max: string;
  minLabel: string;
  maxLabel: string;
  options: { id: string; label: string }[];
  pairs: { id: string; left: string; right: string }[];
};

const s = (v: unknown) => (typeof v === "string" ? v : typeof v === "number" ? String(v) : "");

export function draftFrom(definition: Record<string, unknown> | undefined): ExerciseDraft {
  const d = definition ?? {};
  const options = (Array.isArray(d.options) ? d.options : Array.isArray(d.items) ? d.items : []) as {
    id: string;
    label: string;
  }[];
  return {
    prompt: s(d.prompt),
    hint: s(d.hint),
    placeholder: s(d.placeholder),
    maxLength: s(d.maxLength),
    min: d.min === undefined ? "1" : s(d.min),
    max: d.max === undefined ? "5" : s(d.max),
    minLabel: s(d.minLabel),
    maxLabel: s(d.maxLabel),
    options: options.map((o) => ({ id: s(o.id), label: s(o.label) })),
    pairs: ((Array.isArray(d.pairs) ? d.pairs : []) as { id: string; left: string; right: string }[]).map((p) => ({
      id: s(p.id),
      left: s(p.left),
      right: s(p.right),
    })),
  };
}

/** Entwurf → Definition (leere optionale Felder entfallen). Prüfung danach mit `definitionSchemas`. */
export function definitionFrom(type: ExerciseType, d: ExerciseDraft): Record<string, unknown> {
  const opt = (v: string) => (v.trim() ? v.trim() : undefined);
  const base = { prompt: d.prompt.trim(), hint: opt(d.hint) };
  switch (type) {
    case "single_choice":
    case "multiple_choice":
      return { ...base, options: d.options.map((o) => ({ id: o.id, label: o.label.trim() })) };
    case "checklist":
      return { ...base, items: d.options.map((o) => ({ id: o.id, label: o.label.trim() })) };
    case "free_text":
      return {
        ...base,
        placeholder: opt(d.placeholder),
        maxLength: d.maxLength.trim() ? Number(d.maxLength) : undefined,
      };
    case "reflection":
      return { ...base, placeholder: opt(d.placeholder) };
    case "scale":
      return { ...base, min: Number(d.min), max: Number(d.max), minLabel: opt(d.minLabel), maxLabel: opt(d.maxLabel) };
    case "matching":
      return { ...base, pairs: d.pairs.map((p) => ({ id: p.id, left: p.left.trim(), right: p.right.trim() })) };
  }
}

/** Nächste freie ID (o1, o2 …) – gilt für alle Sprachen gemeinsam. */
export function nextOptionId(existing: { id: string }[]) {
  let n = existing.length + 1;
  const ids = new Set(existing.map((e) => e.id));
  while (ids.has(`o${n}`)) n += 1;
  return `o${n}`;
}

function ExerciseEditor({
  contentId,
  exercise,
  onClose,
}: {
  contentId: string;
  exercise?: CmsExercise;
  onClose: () => void;
}) {
  const t = useTranslations("cms.exercise");
  const tf = useTranslations("cms.form");
  const { run, pending } = useCmsAction();
  const [type, setType] = useState<ExerciseType>(exercise?.type ?? "single_choice");
  const [locale, setLocale] = useState<CmsLocale>(exercise?.translations[0]?.locale ?? "de");
  const [drafts, setDrafts] = useState<Record<CmsLocale, ExerciseDraft>>(() => {
    const rec = Object.fromEntries(
      LOCALES.map((l) => [l, draftFrom(exercise?.translations.find((tr) => tr.locale === l)?.definition)]),
    ) as Record<CmsLocale, ExerciseDraft>;
    if (!exercise) {
      // Zwei leere Auswahlmöglichkeiten bzw. Paare als Startpunkt (gleiche IDs in beiden Sprachen).
      for (const l of LOCALES) {
        rec[l].options = [
          { id: "o1", label: "" },
          { id: "o2", label: "" },
        ];
        rec[l].pairs = [
          { id: "o1", left: "", right: "" },
          { id: "o2", left: "", right: "" },
        ];
      }
    }
    return rec;
  });
  const [errors, setErrors] = useState<CmsLocale[]>([]);
  const d = drafts[locale];
  const set = (patch: Partial<ExerciseDraft>) => setDrafts((s) => ({ ...s, [locale]: { ...s[locale], ...patch } }));
  /** Strukturänderungen (Hinzufügen/Entfernen) gelten für alle Sprachen. */
  const setAll = (fn: (d: ExerciseDraft) => Partial<ExerciseDraft>) =>
    setDrafts((s) => Object.fromEntries(LOCALES.map((l) => [l, { ...s[l], ...fn(s[l]) }])) as typeof s);

  const filled = { de: drafts.de.prompt.trim().length > 0, en: drafts.en.prompt.trim().length > 0 };
  const choice = type === "single_choice" || type === "multiple_choice" || type === "checklist";

  const save = () => {
    const translations = LOCALES.filter((l) => filled[l]).map((l) => ({
      locale: l,
      definition: definitionFrom(type, drafts[l]),
    }));
    if (translations.length === 0) return setErrors([locale]);
    const bad = translations
      .filter((tr) => !definitionSchemas[type].safeParse(tr.definition).success)
      .map((tr) => tr.locale);
    setErrors(bad);
    if (bad.length) {
      setLocale(bad[0]!);
      return;
    }
    run(() => saveExerciseAction({ id: exercise?.id ?? null, contentId, type, translations }), {
      success: tf("saved"),
      onDone: onClose,
    });
  };

  return (
    <Card className="flex flex-col gap-4 border-accent">
      <div className="flex items-start justify-between gap-2">
        <h3 className="text-h3">{exercise ? t("edit") : t("new")}</h3>
        <Button type="button" variant="ghost" size="icon" aria-label={t("cancel")} onClick={onClose}>
          <X aria-hidden />
        </Button>
      </div>
      <SelectField
        label={t("type")}
        value={type}
        onChange={(v) => setType(v as ExerciseType)}
        options={EXERCISE_TYPES.map((ty) => ({ value: ty, label: t(`types.${ty}`) }))}
        hint={exercise ? t("typeLocked") : t(`typeHints.${type}`)}
      />
      <LocaleTabs value={locale} onChange={setLocale} filled={filled} />
      <TextField
        key={`prompt-${locale}`}
        label={t("prompt")}
        value={d.prompt}
        maxLength={1000}
        onChange={(e) => set({ prompt: e.target.value })}
      />
      <TextField
        key={`hint-${locale}`}
        label={t("hint")}
        optionalLabel={tf("optional")}
        value={d.hint}
        maxLength={1000}
        onChange={(e) => set({ hint: e.target.value })}
      />

      {choice ? (
        <fieldset className="flex flex-col gap-2">
          <legend className="mb-1 text-small font-medium text-foreground">
            {type === "checklist" ? t("items") : t("options")}
          </legend>
          {d.options.map((o, i) => (
            <div key={o.id} className="flex items-end gap-2">
              <TextField
                className="flex-1"
                label={t("optionLabel", { n: i + 1 })}
                value={o.label}
                maxLength={300}
                onChange={(e) =>
                  set({ options: d.options.map((x) => (x.id === o.id ? { ...x, label: e.target.value } : x)) })
                }
              />
              <Button
                type="button"
                variant="ghost"
                size="icon"
                aria-label={t("removeOption", { n: i + 1 })}
                disabled={d.options.length <= (type === "checklist" ? 1 : 2)}
                onClick={() => setAll((x) => ({ options: x.options.filter((y) => y.id !== o.id) }))}
              >
                <Trash2 aria-hidden />
              </Button>
            </div>
          ))}
          <Button
            type="button"
            variant="secondary"
            size="sm"
            disabled={d.options.length >= (type === "checklist" ? 20 : 12)}
            onClick={() => setAll((x) => ({ options: [...x.options, { id: nextOptionId(x.options), label: "" }] }))}
          >
            <Plus aria-hidden />
            {t("addOption")}
          </Button>
        </fieldset>
      ) : null}

      {type === "free_text" || type === "reflection" ? (
        <div className="grid gap-4 sm:grid-cols-2">
          <TextField
            key={`ph-${locale}`}
            label={t("placeholder")}
            optionalLabel={tf("optional")}
            value={d.placeholder}
            maxLength={200}
            onChange={(e) => set({ placeholder: e.target.value })}
          />
          {type === "free_text" ? (
            <TextField
              label={t("maxLength")}
              optionalLabel={tf("optional")}
              type="number"
              min={10}
              max={4000}
              value={d.maxLength}
              onChange={(e) => setAll(() => ({ maxLength: e.target.value }))}
            />
          ) : null}
        </div>
      ) : null}

      {type === "scale" ? (
        <div className="grid gap-4 sm:grid-cols-2">
          <TextField
            label={t("min")}
            type="number"
            min={0}
            max={10}
            value={d.min}
            onChange={(e) => setAll(() => ({ min: e.target.value }))}
          />
          <TextField
            label={t("max")}
            type="number"
            min={1}
            max={10}
            value={d.max}
            onChange={(e) => setAll(() => ({ max: e.target.value }))}
          />
          <TextField
            key={`minl-${locale}`}
            label={t("minLabel")}
            optionalLabel={tf("optional")}
            value={d.minLabel}
            maxLength={60}
            onChange={(e) => set({ minLabel: e.target.value })}
          />
          <TextField
            key={`maxl-${locale}`}
            label={t("maxLabel")}
            optionalLabel={tf("optional")}
            value={d.maxLabel}
            maxLength={60}
            onChange={(e) => set({ maxLabel: e.target.value })}
          />
        </div>
      ) : null}

      {type === "matching" ? (
        <fieldset className="flex flex-col gap-3">
          <legend className="mb-1 text-small font-medium text-foreground">{t("pairs")}</legend>
          {d.pairs.map((p, i) => (
            <div key={p.id} className="flex flex-wrap items-end gap-2">
              <TextField
                className="min-w-40 flex-1"
                label={t("left", { n: i + 1 })}
                value={p.left}
                maxLength={200}
                onChange={(e) =>
                  set({ pairs: d.pairs.map((x) => (x.id === p.id ? { ...x, left: e.target.value } : x)) })
                }
              />
              <TextField
                className="min-w-40 flex-1"
                label={t("right", { n: i + 1 })}
                value={p.right}
                maxLength={300}
                onChange={(e) =>
                  set({ pairs: d.pairs.map((x) => (x.id === p.id ? { ...x, right: e.target.value } : x)) })
                }
              />
              <Button
                type="button"
                variant="ghost"
                size="icon"
                aria-label={t("removePair", { n: i + 1 })}
                disabled={d.pairs.length <= 2}
                onClick={() => setAll((x) => ({ pairs: x.pairs.filter((y) => y.id !== p.id) }))}
              >
                <Trash2 aria-hidden />
              </Button>
            </div>
          ))}
          <Button
            type="button"
            variant="secondary"
            size="sm"
            disabled={d.pairs.length >= 10}
            onClick={() => setAll((x) => ({ pairs: [...x.pairs, { id: nextOptionId(x.pairs), left: "", right: "" }] }))}
          >
            <Plus aria-hidden />
            {t("addPair")}
          </Button>
        </fieldset>
      ) : null}

      {errors.length ? (
        <p role="alert" className="text-small text-danger">
          {t("invalid", { locales: errors.map((l) => tf(`locales.${l}`)).join(", ") })}
        </p>
      ) : null}
      <div className="flex flex-wrap gap-2">
        <Button type="button" variant="primary" loading={pending} onClick={save}>
          {tf("save")}
        </Button>
        <Button type="button" variant="secondary" onClick={onClose}>
          {t("cancel")}
        </Button>
      </div>
    </Card>
  );
}

/** Übungen eines Inhalts: Liste (sortierbar), Bearbeiten, Neu, Löschen (nur ohne Antworten). */
export function ExerciseManager({
  contentId,
  exercises,
  locale,
}: {
  contentId: string;
  exercises: CmsExercise[];
  locale: CmsLocale;
}) {
  const t = useTranslations("cms.exercise");
  const tc = useTranslations("common");
  const { run, pending } = useCmsAction();
  const [editing, setEditing] = useState<string | "new" | null>(null);
  const promptOf = (e: CmsExercise) =>
    s((e.translations.find((tr) => tr.locale === locale) ?? e.translations[0])?.definition?.prompt) || t("untitled");

  return (
    <section aria-labelledby="exercises-title" className="flex flex-col gap-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 id="exercises-title" className="text-h3">
          {t("title", { count: exercises.length })}
        </h2>
        {editing === null ? (
          <Button type="button" variant="accent" size="sm" onClick={() => setEditing("new")}>
            <Plus aria-hidden />
            {t("add")}
          </Button>
        ) : null}
      </div>
      {editing === "new" ? <ExerciseEditor contentId={contentId} onClose={() => setEditing(null)} /> : null}
      {exercises.length === 0 && editing !== "new" ? <p className="text-small text-muted">{t("empty")}</p> : null}
      {editing && editing !== "new" ? (
        <ExerciseEditor
          contentId={contentId}
          exercise={exercises.find((e) => e.id === editing)}
          onClose={() => setEditing(null)}
        />
      ) : (
        <SortableList
          items={exercises}
          label={t("listLabel")}
          itemLabel={promptOf}
          disabled={pending}
          onReorder={(ids) => run(() => reorderAction({ kind: "exercises", parentId: contentId, ids }))}
          renderItem={(e) => (
            <div className="flex flex-wrap items-center gap-2">
              <div className="min-w-0 flex-1">
                <p className="truncate text-small font-medium text-foreground">{promptOf(e)}</p>
                <p className="text-caption text-muted">
                  {t(`types.${e.type}`)} · {e.translations.map((tr) => tr.locale.toUpperCase()).join(" / ")}
                </p>
              </div>
              <Button
                type="button"
                variant="ghost"
                size="icon"
                aria-label={t("editItem", { item: promptOf(e) })}
                onClick={() => setEditing(e.id)}
              >
                <Pencil aria-hidden />
              </Button>
              <ConfirmDialog
                trigger={
                  <Button type="button" variant="ghost" size="icon" aria-label={t("deleteItem", { item: promptOf(e) })}>
                    <Trash2 aria-hidden />
                  </Button>
                }
                title={t("deleteTitle")}
                description={t("deleteText")}
                confirmLabel={t("delete")}
                cancelLabel={tc("cancel")}
                onConfirm={() =>
                  run(() => deleteEntityAction({ entity: "exercise", id: e.id }), { success: t("deleted") })
                }
              />
            </div>
          )}
        />
      )}
    </section>
  );
}
