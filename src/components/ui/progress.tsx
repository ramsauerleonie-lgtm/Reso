import { cn } from "@/lib/utils";

type ProgressProps = {
  /** 0–100 */
  value: number;
  label: string;
  /** Visually show the label above the bar. */
  showLabel?: boolean;
  valueText?: string;
  tone?: "navy" | "gold";
  className?: string;
};

/** Linear progress bar (board 04 #1/#3/#4, board 09 #2). */
export function Progress({ value, label, showLabel, valueText, tone = "navy", className }: ProgressProps) {
  const v = Math.max(0, Math.min(100, Math.round(value)));
  return (
    <div className={cn("w-full", className)}>
      {showLabel ? (
        <div className="mb-1.5 flex items-baseline justify-between text-small">
          <span className="text-foreground">{label}</span>
          {valueText ? <span className="tabular text-muted">{valueText}</span> : null}
        </div>
      ) : null}
      <div
        role="progressbar"
        aria-label={label}
        aria-valuemin={0}
        aria-valuemax={100}
        aria-valuenow={v}
        aria-valuetext={valueText}
        className="h-1.5 w-full overflow-hidden rounded-full bg-track"
      >
        <div
          className={cn(
            "h-full rounded-full transition-[width] duration-500 ease-out",
            tone === "gold" ? "bg-primary" : "bg-accent",
          )}
          style={{ width: `${v}%` }}
        />
      </div>
    </div>
  );
}

/** Segmented step indicator used in onboarding and check-in (board 02, 03). */
export function StepProgress({
  total,
  current,
  label,
  className,
}: {
  total: number;
  /** 1-based index of the current step. */
  current: number;
  label: string;
  className?: string;
}) {
  return (
    <div
      role="progressbar"
      aria-label={label}
      aria-valuemin={1}
      aria-valuemax={total}
      aria-valuenow={current}
      className={cn("flex w-full max-w-60 gap-1.5", className)}
    >
      {Array.from({ length: total }, (_, i) => (
        <span
          key={i}
          className={cn(
            "h-1 flex-1 rounded-full transition-colors",
            i + 1 === current ? "bg-accent" : i + 1 < current ? "bg-accent/35" : "bg-track",
          )}
        />
      ))}
    </div>
  );
}
