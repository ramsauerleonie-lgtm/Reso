"use client";

import { RadioGroup } from "radix-ui";
import { cn } from "@/lib/utils";

type ScaleRatingProps = {
  label: string;
  icon?: React.ReactNode;
  value?: number;
  onChange: (value: number) => void;
  min?: number;
  max?: number;
  /** Accessible names for the ends, e.g. „sehr wenig“ / „sehr viel“. */
  lowLabel?: string;
  highLabel?: string;
};

/**
 * Voluntary 1–5 self-assessment row (board 03 #2). Optional by design: no value is pre-selected,
 * and the value is never interpreted as a diagnosis.
 */
export function ScaleRating({ label, icon, value, onChange, min = 1, max = 5, lowLabel, highLabel }: ScaleRatingProps) {
  const steps = Array.from({ length: max - min + 1 }, (_, i) => min + i);
  return (
    <div className="flex items-center gap-2 rounded-lg border border-border bg-surface px-3 py-2.5 shadow-card">
      {icon ? (
        <span aria-hidden className="text-foreground [&_svg]:size-6 [&_svg]:stroke-[1.5]">
          {icon}
        </span>
      ) : null}
      <span className="min-w-0 flex-1 text-small font-medium text-foreground">{label}</span>
      <RadioGroup.Root
        aria-label={label}
        orientation="horizontal"
        value={value !== undefined ? String(value) : ""}
        onValueChange={(v) => onChange(Number(v))}
        className="flex items-center gap-0.5"
      >
        {steps.map((s) => (
          <RadioGroup.Item
            key={s}
            value={String(s)}
            aria-label={
              s === min && lowLabel ? `${s} – ${lowLabel}` : s === max && highLabel ? `${s} – ${highLabel}` : String(s)
            }
            className={cn(
              "grid size-9 place-items-center rounded-full text-small text-body transition-colors",
              "hover:bg-surface-muted data-[state=checked]:bg-accent data-[state=checked]:font-semibold data-[state=checked]:text-accent-foreground",
              "focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-ring",
            )}
          >
            {s}
          </RadioGroup.Item>
        ))}
      </RadioGroup.Root>
    </div>
  );
}
