"use client";

import { Fragment, useId, useRef, useState } from "react";
import { cn } from "@/lib/utils";

/** Remove everything except A–Z/0–9, upper-case, and cut to the total length. */
export function normalizeCode(raw: string, groups: number[]) {
  const total = groups.reduce((a, b) => a + b, 0);
  return raw
    .toUpperCase()
    .replace(/[^A-Z0-9]/g, "")
    .slice(0, total);
}

/** "JOY7B2026" + [3,2,4] → "JOY-7B-2026" */
export function formatCode(normalized: string, groups: number[]) {
  const parts: string[] = [];
  let i = 0;
  for (const g of groups) {
    if (i >= normalized.length) break;
    parts.push(normalized.slice(i, i + g));
    i += g;
  }
  return parts.join("-");
}

type CodeInputProps = {
  label: string;
  /** Characters per group, e.g. [3, 2, 4] for JOY-7B-2026 (board 01 #2). */
  groups?: number[];
  value: string;
  onChange: (normalized: string) => void;
  onComplete?: (normalized: string) => void;
  error?: string;
  hint?: string;
  name?: string;
  disabled?: boolean;
  autoFocus?: boolean;
};

/**
 * Segmented code entry. A single real <input> sits on top of the boxes, so typing,
 * pasting, autofill and screen readers behave like a normal text field.
 */
export function CodeInput({
  label,
  groups = [3, 2, 4],
  value,
  onChange,
  onComplete,
  error,
  hint,
  name,
  disabled,
  autoFocus,
}: CodeInputProps) {
  const id = useId();
  const ref = useRef<HTMLInputElement>(null);
  const [focused, setFocused] = useState(false);
  const total = groups.reduce((a, b) => a + b, 0);
  const chars = value.split("");
  const describedBy = error ? `${id}-error` : hint ? `${id}-hint` : undefined;

  let index = 0;
  return (
    <div className="flex flex-col gap-2">
      <label htmlFor={id} className="sr-only">
        {label}
      </label>
      <div className="relative" onClick={() => ref.current?.focus()}>
        <div aria-hidden="true" className="flex w-full max-w-[26rem] items-center gap-1 sm:gap-1.5">
          {groups.map((g, gi) => (
            <Fragment key={gi}>
              {gi > 0 ? <span className="flex-none px-0.5 text-h2 text-foreground">–</span> : null}
              <div className="flex min-w-0 items-center gap-1 sm:gap-1.5" style={{ flexGrow: g, flexBasis: 0 }}>
                {Array.from({ length: g }, () => {
                  const i = index++;
                  const isActive = focused && i === Math.min(chars.length, total - 1);
                  return (
                    <span
                      key={i}
                      className={cn(
                        "grid h-13 min-w-0 flex-1 place-items-center rounded-sm border bg-surface text-h2 font-semibold text-foreground shadow-card",
                        isActive ? "border-accent ring-3 ring-ring/20" : "border-border-input",
                        error && "border-danger",
                      )}
                    >
                      {chars[i] ?? ""}
                    </span>
                  );
                })}
              </div>
            </Fragment>
          ))}
        </div>
        <input
          ref={ref}
          id={id}
          name={name}
          value={formatCode(value, groups)}
          onChange={(e) => {
            const next = normalizeCode(e.target.value, groups);
            onChange(next);
            if (next.length === total) onComplete?.(next);
          }}
          onFocus={() => setFocused(true)}
          onBlur={() => setFocused(false)}
          autoComplete="off"
          autoCapitalize="characters"
          autoCorrect="off"
          spellCheck={false}
          inputMode="text"
          maxLength={total + groups.length - 1}
          disabled={disabled}
          autoFocus={autoFocus}
          aria-invalid={error ? true : undefined}
          aria-describedby={describedBy}
          className="absolute inset-0 h-full w-full cursor-text opacity-0"
        />
      </div>
      {error ? (
        <p id={`${id}-error`} role="alert" className="text-small text-danger">
          {error}
        </p>
      ) : hint ? (
        <p id={`${id}-hint`} className="text-small text-muted">
          {hint}
        </p>
      ) : null}
    </div>
  );
}
