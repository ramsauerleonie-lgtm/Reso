"use client";

import { useId } from "react";
import { Checkbox as RCheckbox } from "radix-ui";
import { Check } from "lucide-react";
import { cn } from "@/lib/utils";

type CheckboxProps = React.ComponentProps<typeof RCheckbox.Root> & {
  label: React.ReactNode;
  description?: string;
  /** Label nur für Screenreader (z. B. Auswahl in Listen); Trefferfläche bleibt ≥ 44 px. */
  hideLabel?: boolean;
};

/** Checkbox with label (board 01 #4 „Auf diesem Gerät angemeldet bleiben“, board 02 #1). */
export function Checkbox({ label, description, hideLabel, className, id, ...props }: CheckboxProps) {
  const auto = useId();
  const cid = id ?? auto;
  return (
    <div className={cn("flex items-start gap-3", className)}>
      <RCheckbox.Root
        id={cid}
        aria-describedby={description ? `${cid}-desc` : undefined}
        className={cn(
          "peer mt-0.5 grid size-6 shrink-0 place-items-center rounded-[6px] border-[1.5px] border-border-input bg-surface",
          "data-[state=checked]:border-accent data-[state=checked]:bg-accent data-[state=checked]:text-accent-foreground",
          "focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring",
          "disabled:opacity-50",
          hideLabel && "relative before:absolute before:-inset-2.5 before:content-['']",
        )}
        {...props}
      >
        <RCheckbox.Indicator>
          <Check className="size-4 stroke-3" aria-hidden />
        </RCheckbox.Indicator>
      </RCheckbox.Root>
      <div className={cn("flex flex-col gap-0.5", hideLabel && "sr-only")}>
        <label htmlFor={cid} className="cursor-pointer text-small text-foreground">
          {label}
        </label>
        {description ? (
          <p id={`${cid}-desc`} className="text-caption text-muted">
            {description}
          </p>
        ) : null}
      </div>
    </div>
  );
}
