"use client";

import { Check } from "lucide-react";
import { cn } from "@/lib/utils";

export type SelectTileOption = { value: string; label: string; icon: React.ReactNode };

type SelectTilesProps = {
  legend: string;
  /** Visible helper, e.g. „Wähle bis zu 4 Ziele“. */
  description?: string;
  options: SelectTileOption[];
  value: string[];
  onChange: (next: string[]) => void;
  max?: number;
  /** Announced when the limit is reached. */
  limitMessage?: string;
};

/** Multi-select icon tiles with gold check (board 02 #3 „Was möchtest du stärken?“). */
export function SelectTiles({ legend, description, options, value, onChange, max, limitMessage }: SelectTilesProps) {
  const atLimit = max !== undefined && value.length >= max;
  return (
    <fieldset>
      <legend className="sr-only">{legend}</legend>
      {description ? <p className="mb-4 text-small text-body">{description}</p> : null}
      <div className="grid grid-cols-2 gap-3">
        {options.map((o) => {
          const checked = value.includes(o.value);
          const disabled = !checked && atLimit;
          return (
            <label
              key={o.value}
              className={cn(
                "relative flex min-h-28 cursor-pointer flex-col items-center justify-center gap-2 rounded-lg border p-4 text-center transition-colors",
                "has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-offset-2 has-[:focus-visible]:outline-ring",
                checked
                  ? "border-primary bg-warning-surface"
                  : "border-border bg-surface shadow-card hover:border-border-strong",
                disabled && "cursor-not-allowed opacity-55",
              )}
            >
              <input
                type="checkbox"
                className="sr-only"
                checked={checked}
                disabled={disabled}
                onChange={() => onChange(checked ? value.filter((v) => v !== o.value) : [...value, o.value])}
              />
              <span
                aria-hidden
                className={cn(
                  "absolute top-2.5 right-2.5 grid size-6 place-items-center rounded-full border-[1.5px]",
                  checked ? "border-primary bg-primary text-primary-foreground" : "border-border-input bg-surface",
                )}
              >
                {checked ? <Check className="size-4 stroke-3" /> : null}
              </span>
              <span aria-hidden className="text-foreground [&_svg]:size-9 [&_svg]:stroke-[1.4]">
                {o.icon}
              </span>
              <span className="text-base font-medium text-foreground">{o.label}</span>
            </label>
          );
        })}
      </div>
      <p aria-live="polite" className="sr-only">
        {atLimit && limitMessage ? limitMessage : ""}
      </p>
    </fieldset>
  );
}
