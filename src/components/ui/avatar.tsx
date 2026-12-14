import { cn } from "@/lib/utils";

/** Initials avatar in gold (board 10 #1). No photo uploads for minors by default. */
export function Avatar({
  name,
  size = "md",
  className,
}: {
  name: string;
  size?: "sm" | "md" | "lg";
  className?: string;
}) {
  // Nur Buchstaben/Ziffern berücksichtigen (z. B. „Ada [DEMO]“ → „AD“, nicht „A[“).
  const words = name
    .split(/\s+/)
    .map((w) => w.replace(/[^\p{L}\p{N}]/gu, ""))
    .filter(Boolean);
  const display =
    (words.length >= 2 ? words[0]![0]! + words[1]![0]! : (words[0]?.slice(0, 2) ?? "")).toUpperCase() || "?";
  return (
    <span
      aria-hidden="true"
      data-initials={display}
      className={cn(
        // Initials are drawn via CSS so they never leak into a parent link's accessible name.
        "before:content-[attr(data-initials)]",
        "inline-grid shrink-0 place-items-center rounded-full bg-primary font-semibold text-primary-foreground",
        size === "sm" && "size-9 text-small",
        size === "md" && "size-11 text-base",
        size === "lg" && "size-18 text-h1",
        className,
      )}
    />
  );
}
