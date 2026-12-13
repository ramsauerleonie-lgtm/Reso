import { cn } from "@/lib/utils";

type ProgressRingProps = {
  /** 0–100 */
  value: number;
  label: string;
  /** Caption below the number, e.g. „Diese Woche aktiv“. */
  caption?: string;
  size?: number;
  stroke?: number;
  className?: string;
};

/**
 * Navy/gold ring (board 03 #1, board 08 #1).
 * Product decision: value is derived from learning activity only, never from mood data.
 */
export function ProgressRing({ value, label, caption, size = 184, stroke = 10, className }: ProgressRingProps) {
  const v = Math.max(0, Math.min(100, Math.round(value)));
  const r = (size - stroke) / 2;
  const c = 2 * Math.PI * r;
  return (
    <div
      role="img"
      aria-label={`${label}: ${v} %`}
      className={cn("relative inline-grid place-items-center", className)}
      style={{ width: size, height: size }}
    >
      <svg width={size} height={size} viewBox={`0 0 ${size} ${size}`} className="-rotate-90" aria-hidden="true">
        <circle cx={size / 2} cy={size / 2} r={r} fill="none" stroke="var(--ring-track)" strokeWidth={stroke} />
        <circle
          cx={size / 2}
          cy={size / 2}
          r={r}
          fill="none"
          stroke="var(--ring-progress)"
          strokeWidth={stroke}
          strokeLinecap="round"
          strokeDasharray={c}
          strokeDashoffset={c * (1 - v / 100)}
          className="transition-[stroke-dashoffset] duration-700 ease-out"
        />
      </svg>
      <div className="absolute inset-0 grid place-content-center text-center" aria-hidden="true">
        <span className="tabular font-semibold leading-none text-foreground" style={{ fontSize: size * 0.27 }}>
          {v}
          <span style={{ fontSize: size * 0.15 }}>%</span>
        </span>
        {caption ? <span className="mt-1.5 text-small text-body">{caption}</span> : null}
      </div>
    </div>
  );
}
