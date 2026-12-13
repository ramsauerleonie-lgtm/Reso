"use client";

import { useId } from "react";
import { Switch as RSwitch } from "radix-ui";
import { cn } from "@/lib/utils";

type SwitchProps = React.ComponentProps<typeof RSwitch.Root> & {
  label: string;
  description?: string;
  /** Leading icon (settings rows, board 05 #3 „Bildschirm beim Hören dimmen“). */
  icon?: React.ReactNode;
  tone?: "navy" | "green";
};

export function Switch({ label, description, icon, tone = "navy", className, id, ...props }: SwitchProps) {
  const auto = useId();
  const sid = id ?? auto;
  return (
    <div className={cn("flex min-h-11 items-center gap-3", className)}>
      {icon ? (
        <span className="text-foreground [&_svg]:size-5" aria-hidden>
          {icon}
        </span>
      ) : null}
      <div className="flex min-w-0 flex-1 flex-col">
        <label htmlFor={sid} className="cursor-pointer text-small font-medium text-foreground">
          {label}
        </label>
        {description ? (
          <p id={`${sid}-desc`} className="text-caption text-muted">
            {description}
          </p>
        ) : null}
      </div>
      <RSwitch.Root
        id={sid}
        aria-describedby={description ? `${sid}-desc` : undefined}
        className={cn(
          "relative h-7 w-12 shrink-0 rounded-full bg-border-input transition-colors",
          tone === "green" ? "data-[state=checked]:bg-success-fill" : "data-[state=checked]:bg-accent",
          "focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring disabled:opacity-50",
        )}
        {...props}
      >
        <RSwitch.Thumb className="block size-6 translate-x-0.5 rounded-full bg-white shadow-[0_1px_3px_rgb(0_0_0/0.25)] transition-transform duration-200 data-[state=checked]:translate-x-[1.375rem]" />
      </RSwitch.Root>
    </div>
  );
}
