"use client";

import { useEffect, useId, useMemo, useRef, useState } from "react";
import { useTranslations } from "next-intl";
import { Lock } from "lucide-react";
import { Checkbox } from "@/components/ui/checkbox";
import { TextAreaField } from "@/components/ui/field";
import { ScaleRating } from "@/components/ui/scale-rating";
import { cn } from "@/lib/utils";
import { saveExerciseAnswerAction } from "../actions";
import type { Answer, Exercise } from "../definitions";

export type SaveState = "idle" | "saving" | "saved" | "error";

const AUTOSAVE_MS = 900;

/** Speichert Antworten automatisch (entprellt). Gibt Status für die Anzeige zurück. */
export function useAutosave(exerciseId: string, onSaved?: (answer: Answer) => void) {
  const [state, setState] = useState<SaveState>("idle");
  const [error, setError] = useState<string | null>(null);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const latest = useRef<Answer | null>(null);

  const flush = async () => {
    if (timer.current) clearTimeout(timer.current);
    timer.current = null;
    const answer = latest.current;
    if (!answer) return;
    latest.current = null;
    setState("saving");
    const result = await saveExerciseAnswerAction(exerciseId, answer);
    if (result.ok) {
      setState("saved");
      setError(null);
      onSaved?.(answer);
    } else {
      setState("error");
      setError(result.error);
    }
  };

  const schedule = (answer: Answer, immediate = false) => {
    latest.current = answer;
    if (timer.current) clearTimeout(timer.current);
    if (immediate) void flush();
    else timer.current = setTimeout(() => void flush(), AUTOSAVE_MS);
  };

  useEffect(
    () => () => {
      if (timer.current && latest.current) {
        clearTimeout(timer.current);
        void saveExerciseAnswerAction(exerciseId, latest.current);
      }
    },
    [exerciseId],
  );

  return { state, error, schedule, flush };
}

export function SaveIndicator({ state, error }: { state: SaveState; error: string | null }) {
  const t = useTranslations("programs.exercise");
  const te = useTranslations("authErrors");
  return (
    <p
      role="status"
      aria-live="polite"
      className={cn("min-h-5 text-caption", state === "error" ? "text-danger" : "text-muted")}
    >
      {state === "saving"
        ? t("saving")
        : state === "saved"
          ? t("saved")
          : state === "error"
            ? te((error ?? "generic") as never)
            : ""}
    </p>
  );
}

type ExerciseFieldProps = {
  exercise: Exercise;
  initial?: Answer;
  /** Workbook: große handschriftliche Antwortfelder */
  handwriting?: boolean;
  onAnswered?: (answer: Answer) => void;
};

/** Eine Übung darstellen und Antworten automatisch speichern. */
export function ExerciseField({ exercise, initial, handwriting, onAnswered }: ExerciseFieldProps) {
  const t = useTranslations("programs.exercise");
  const autosave = useAutosave(exercise.id, onAnswered);
  const headingId = useId();
  const d = exercise.definition;

  return (
    <fieldset aria-labelledby={headingId} className="flex flex-col gap-3">
      <legend id={headingId} className="text-base font-semibold text-foreground">
        {d.prompt}
      </legend>
      {d.hint ? <p className="-mt-1 text-small text-body">{d.hint}</p> : null}
      <ExerciseInput exercise={exercise} initial={initial} handwriting={handwriting} onChange={autosave.schedule} />
      {exercise.type === "reflection" ? (
        <p className="inline-flex items-center gap-1.5 text-caption text-muted">
          <Lock aria-hidden className="size-3.5" />
          {t("privateHint")}
        </p>
      ) : null}
      <SaveIndicator state={autosave.state} error={autosave.error} />
    </fieldset>
  );
}

function ExerciseInput({
  exercise,
  initial,
  handwriting,
  onChange,
}: {
  exercise: Exercise;
  initial?: Answer;
  handwriting?: boolean;
  onChange: (answer: Answer, immediate?: boolean) => void;
}) {
  const t = useTranslations("programs.exercise");
  switch (exercise.type) {
    case "single_choice":
    case "multiple_choice":
      return (
        <ChoiceInput
          options={exercise.definition.options}
          multiple={exercise.type === "multiple_choice"}
          initial={initial?.kind === "choice" ? initial.selected : []}
          onChange={(selected) => onChange({ kind: "choice", selected }, true)}
          name={exercise.id}
        />
      );
    case "checklist":
      return (
        <ChoiceInput
          options={exercise.definition.items}
          multiple
          initial={initial?.kind === "checklist" ? initial.checked : []}
          onChange={(checked) => onChange({ kind: "checklist", checked }, true)}
          name={exercise.id}
        />
      );
    case "free_text":
    case "reflection": {
      const max = exercise.type === "free_text" ? (exercise.definition.maxLength ?? 4000) : 4000;
      return (
        <TextAreaField
          label={t("answerLabel")}
          hideLabel
          handwriting={handwriting}
          counter
          maxLength={max}
          placeholder={exercise.definition.placeholder}
          defaultValue={initial?.kind === "text" ? initial.text : ""}
          onChange={(e) => onChange({ kind: "text", text: e.target.value })}
          onBlur={(e) => onChange({ kind: "text", text: e.target.value }, true)}
        />
      );
    }
    case "scale":
      return (
        <ScaleInput
          label={exercise.definition.prompt}
          min={exercise.definition.min}
          max={exercise.definition.max}
          lowLabel={exercise.definition.minLabel}
          highLabel={exercise.definition.maxLabel}
          initial={initial?.kind === "scale" ? initial.value : undefined}
          onChange={(value) => onChange({ kind: "scale", value }, true)}
        />
      );
    case "matching":
      return (
        <MatchingInput
          pairs={exercise.definition.pairs}
          initial={initial?.kind === "matching" ? initial.matches : {}}
          onChange={(matches) => onChange({ kind: "matching", matches }, true)}
        />
      );
  }
}

function ChoiceInput({
  options,
  multiple,
  initial,
  onChange,
  name,
}: {
  options: { id: string; label: string }[];
  multiple: boolean;
  initial: string[];
  onChange: (selected: string[]) => void;
  name: string;
}) {
  const [selected, setSelected] = useState<string[]>(initial);
  const update = (next: string[]) => {
    setSelected(next);
    onChange(next);
  };
  if (multiple) {
    return (
      <div className="flex flex-col gap-1">
        {options.map((o) => (
          <Checkbox
            key={o.id}
            label={o.label}
            checked={selected.includes(o.id)}
            onCheckedChange={(on) => update(on ? [...selected, o.id] : selected.filter((s) => s !== o.id))}
            className="min-h-11 items-center rounded-md px-1"
          />
        ))}
      </div>
    );
  }
  return (
    <div className="flex flex-col gap-2">
      {options.map((o) => (
        <label
          key={o.id}
          className={cn(
            "flex min-h-12 cursor-pointer items-center gap-3 rounded-md border bg-surface px-4 py-2 text-base text-foreground",
            "has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-offset-2 has-[:focus-visible]:outline-ring",
            selected.includes(o.id) ? "border-accent bg-surface-selected" : "border-border-input",
          )}
        >
          <input
            type="radio"
            name={name}
            value={o.id}
            checked={selected.includes(o.id)}
            onChange={() => update([o.id])}
            className="size-5 accent-[var(--accent)]"
          />
          {o.label}
        </label>
      ))}
    </div>
  );
}

function ScaleInput(props: {
  label: string;
  min: number;
  max: number;
  lowLabel?: string;
  highLabel?: string;
  initial?: number;
  onChange: (value: number) => void;
}) {
  const [value, setValue] = useState(props.initial);
  return (
    <div className="flex flex-col gap-1.5">
      <ScaleRating
        label={props.label}
        min={props.min}
        max={props.max}
        lowLabel={props.lowLabel}
        highLabel={props.highLabel}
        value={value}
        onChange={(v) => {
          setValue(v);
          props.onChange(v);
        }}
      />
      {props.lowLabel || props.highLabel ? (
        <p aria-hidden className="flex justify-between text-caption text-muted">
          <span>{props.lowLabel}</span>
          <span>{props.highLabel}</span>
        </p>
      ) : null}
    </div>
  );
}

/** Zuordnung per Auswahlliste (tastatur- und screenreadertauglich statt Drag-and-drop). */
function MatchingInput({
  pairs,
  initial,
  onChange,
}: {
  pairs: { id: string; left: string; right: string }[];
  initial: Record<string, string>;
  onChange: (matches: Record<string, string>) => void;
}) {
  const t = useTranslations("programs.exercise");
  const [matches, setMatches] = useState(initial);
  // Rechte Spalte in fester, von der Reihenfolge links unabhängiger Ordnung (alphabetisch).
  const rights = useMemo(() => [...pairs].sort((a, b) => a.right.localeCompare(b.right)), [pairs]);
  return (
    <div className="flex flex-col gap-3">
      {pairs.map((p) => (
        <div key={p.id} className="grid gap-1.5 sm:grid-cols-[1fr_1.4fr] sm:items-center">
          <label htmlFor={`match-${p.id}`} className="text-base text-foreground">
            {p.left}
          </label>
          <select
            id={`match-${p.id}`}
            value={matches[p.id] ?? ""}
            onChange={(e) => {
              const next = { ...matches };
              if (e.target.value) next[p.id] = e.target.value;
              else delete next[p.id];
              setMatches(next);
              onChange(next);
            }}
            className="h-11 rounded-md border border-border-input bg-surface px-3 text-base text-foreground"
          >
            <option value="">{t("chooseMatch")}</option>
            {rights.map((r) => (
              <option key={r.id} value={r.id}>
                {r.right}
              </option>
            ))}
          </select>
        </div>
      ))}
    </div>
  );
}
