import { cn } from "@/lib/utils";

/**
 * TEMPORARY PLACEHOLDER – the original Resonanz Valley logo file has not been delivered yet.
 * Do not redraw or "improve" the original mark here. Replace this component's internals with the
 * official SVG (public/brand/logo.svg) once available; all usages go through <Logo>/<LogoMark>.
 * See PROJECT_STATUS.md → „Fehlende Materialien“.
 */
export const LOGO_IS_PLACEHOLDER = true;

export function LogoMark({ className, title }: { className?: string; title?: string }) {
  return (
    <svg
      viewBox="0 0 64 64"
      className={cn("shrink-0", className)}
      role={title ? "img" : undefined}
      aria-hidden={title ? undefined : true}
      data-placeholder="logo"
    >
      {title ? <title>{title}</title> : null}
      <circle cx="32" cy="32" r="32" fill="var(--rv-gold)" />
      <text
        x="32"
        y="44"
        textAnchor="middle"
        fontFamily="var(--font-sans)"
        fontWeight="800"
        fontSize="36"
        fill="#fff"
      >
        R
      </text>
    </svg>
  );
}

type LogoProps = {
  /** inline = mark left of wordmark (app header); stacked = large centred (start page). */
  layout?: "inline" | "stacked";
  className?: string;
  /** Accessible name, e.g. „Resonanz Valley – Startseite“. */
  label: string;
};

export function Logo({ layout = "inline", className, label }: LogoProps) {
  const stacked = layout === "stacked";
  return (
    <span
      role="img"
      aria-label={label}
      title="Logo-Platzhalter – Originaldatei fehlt"
      data-placeholder="logo"
      className={cn("inline-flex items-center text-foreground", stacked ? "flex-col gap-3" : "gap-2", className)}
    >
      <LogoMark className={stacked ? "size-24" : "size-9"} />
      <span aria-hidden className={cn("flex flex-col leading-[0.85]", stacked && "items-center")}>
        <span className={cn("font-bold tracking-tight lowercase", stacked ? "text-[2.1rem]" : "text-[1.02rem]")}>
          resonanz
        </span>
        <span className={cn("font-bold tracking-tight lowercase", stacked ? "text-[2.1rem]" : "text-[1.02rem]")}>
          valley
        </span>
        <span className={cn("mt-1 font-medium tracking-[0.2em] uppercase", stacked ? "text-[0.62rem]" : "text-[0.34rem]")}>
          Gundl Kutschera
        </span>
      </span>
    </span>
  );
}
