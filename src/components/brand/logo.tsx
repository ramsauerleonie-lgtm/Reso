import Image from "next/image";
import { cn } from "@/lib/utils";

/**
 * Original Resonanz Valley logo (raster files supplied by the client, see docs/design/logo/).
 * Only the white background was removed – never redraw or recolour the mark.
 * Replace the files in public/brand/ once an official SVG is available.
 */
const FILES = {
  mark: { src: "/brand/logo-mark.png", width: 342, height: 342 },
  inline: { src: "/brand/logo-inline.png", width: 413, height: 129 },
  stacked: { src: "/brand/logo-stacked.png", width: 873, height: 804 },
} as const;

/** Decorative round mark; pass `title` when it carries meaning on its own. */
export function LogoMark({ className, title }: { className?: string; title?: string }) {
  return (
    <Image
      {...FILES.mark}
      alt={title ?? ""}
      unoptimized
      loading="eager"
      className={cn("shrink-0 object-contain", className)}
    />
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
    // Dark mode: white plate, because the navy wordmark must not be recoloured.
    <span
      className={cn(
        "inline-flex w-fit items-center dark:rounded-md dark:bg-white",
        stacked ? "dark:p-4" : "dark:px-2 dark:py-1",
        className,
      )}
    >
      <Image
        {...FILES[layout]}
        alt={label}
        unoptimized
        loading="eager"
        className={cn("w-auto", stacked ? "h-44" : "h-9")}
      />
    </span>
  );
}
