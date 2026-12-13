"use client";

import { ToggleGroup } from "radix-ui";
import { cn } from "@/lib/utils";

export type SegmentOption = { value: string; label: string; icon?: React.ReactNode };

type SegmentedProps = {
  label: string;
  options: SegmentOption[];
  value: string;
  onChange: (value: string) => void;
  className?: string;
};

/** Two-to-three way switch („Meine | Entdecken“, „Alle | Ungelesen“). */
export function Segmented({ label, options, value, onChange, className }: SegmentedProps) {
  return (
    <ToggleGroup.Root
      type="single"
      aria-label={label}
      value={value}
      onValueChange={(v) => v && onChange(v)}
      className={cn("grid auto-cols-fr grid-flow-col gap-1 rounded-md bg-surface-muted p-1", className)}
    >
      {options.map((o) => (
        <ToggleGroup.Item
          key={o.value}
          value={o.value}
          className={cn(
            "inline-flex h-10 items-center justify-center gap-1.5 rounded-[0.6rem] px-3 text-small font-medium text-foreground transition-colors",
            "data-[state=on]:bg-accent data-[state=on]:text-accent-foreground data-[state=on]:shadow-card",
            "focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-ring",
          )}
        >
          {o.icon}
          {o.label}
        </ToggleGroup.Item>
      ))}
    </ToggleGroup.Root>
  );
}

type ChipGroupProps = {
  label: string;
  options: SegmentOption[];
  className?: string;
} & (
  | { multiple?: false; value: string; onChange: (value: string) => void }
  | { multiple: true; value: string[]; onChange: (value: string[]) => void }
);

/** Horizontal filter chips („Alle · Schule · Jugendliche“, „Ruhe · Energie · Mut“). Scrolls on small screens. */
export function ChipGroup(props: ChipGroupProps) {
  const { label, options, className } = props;
  const itemClass = cn(
    "inline-flex h-9 shrink-0 items-center gap-1.5 rounded-full border border-border bg-surface px-3.5 text-small text-foreground transition-colors",
    "hover:border-border-strong [&_svg]:size-4",
    "data-[state=on]:border-accent data-[state=on]:bg-accent data-[state=on]:text-accent-foreground",
    "focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-ring",
  );
  const rootClass = cn("-mx-1 flex gap-2 overflow-x-auto px-1 py-1 [scrollbar-width:none]", className);
  if (props.multiple) {
    return (
      <ToggleGroup.Root
        type="multiple"
        aria-label={label}
        value={props.value}
        onValueChange={props.onChange}
        className={rootClass}
      >
        {options.map((o) => (
          <ToggleGroup.Item key={o.value} value={o.value} className={itemClass}>
            {o.icon}
            {o.label}
          </ToggleGroup.Item>
        ))}
      </ToggleGroup.Root>
    );
  }
  return (
    <ToggleGroup.Root
      type="single"
      aria-label={label}
      value={props.value}
      onValueChange={(v) => v && props.onChange(v)}
      className={rootClass}
    >
      {options.map((o) => (
        <ToggleGroup.Item key={o.value} value={o.value} className={itemClass}>
          {o.icon}
          {o.label}
        </ToggleGroup.Item>
      ))}
    </ToggleGroup.Root>
  );
}
