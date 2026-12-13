"use client";

import { RadioGroup } from "radix-ui";
import { CheckCircle2 } from "lucide-react";
import { cn } from "@/lib/utils";

export type RadioCardOption = {
  value: string;
  title: string;
  description?: string;
  icon?: React.ReactNode;
  disabled?: boolean;
};

type RadioCardGroupProps = Omit<React.ComponentProps<typeof RadioGroup.Root>, "children"> & {
  label: string;
  options: RadioCardOption[];
  /** "dot" = radio circle left (board 02 #2); "check" = check badge right (board 03 #4). */
  indicator?: "dot" | "check";
};

/** Large selectable cards with radio semantics. */
export function RadioCardGroup({ label, options, indicator = "dot", className, ...props }: RadioCardGroupProps) {
  return (
    <RadioGroup.Root aria-label={label} className={cn("flex flex-col gap-3", className)} {...props}>
      {options.map((o) => (
        <RadioGroup.Item
          key={o.value}
          value={o.value}
          disabled={o.disabled}
          className={cn(
            "group flex w-full items-center gap-4 rounded-lg border bg-surface p-4 text-left shadow-card transition-colors",
            "border-border hover:border-border-strong",
            "data-[state=checked]:border-[1.5px] data-[state=checked]:border-accent data-[state=checked]:bg-surface-selected",
            "focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring disabled:opacity-50",
          )}
        >
          {indicator === "dot" ? (
            <span className="grid size-6 shrink-0 place-items-center rounded-full border-[1.5px] border-border-input group-data-[state=checked]:border-accent">
              <RadioGroup.Indicator className="size-3 rounded-full bg-accent" />
            </span>
          ) : null}
          {o.icon ? (
            <span
              className="grid size-12 shrink-0 place-items-center rounded-md bg-surface text-foreground [&_svg]:size-7 [&_svg]:stroke-[1.5]"
              aria-hidden
            >
              {o.icon}
            </span>
          ) : null}
          <span className="flex min-w-0 flex-1 flex-col gap-0.5">
            <span className="text-base font-semibold text-foreground">{o.title}</span>
            {o.description ? <span className="text-small text-body">{o.description}</span> : null}
          </span>
          {indicator === "check" ? (
            <RadioGroup.Indicator className="self-start text-foreground">
              <CheckCircle2 className="size-6 fill-accent stroke-accent-foreground" aria-hidden />
            </RadioGroup.Indicator>
          ) : null}
        </RadioGroup.Item>
      ))}
    </RadioGroup.Root>
  );
}
