import { cva, type VariantProps } from "class-variance-authority";
import { cn } from "@/lib/utils";

/** Rounded square/circle holding a line icon (list rows, notifications, module media). */
export const iconTileVariants = cva(
  "inline-flex shrink-0 items-center justify-center [&_svg]:stroke-[1.75]",
  {
    variants: {
      tone: {
        sky: "bg-surface-selected text-foreground",
        gold: "bg-warning-surface text-[color:var(--rv-gold-strong)]",
        green: "bg-success-surface text-success",
        orange: "bg-trend-down-surface text-trend-down",
        navy: "bg-accent text-accent-foreground",
        plain: "text-foreground",
      },
      size: {
        sm: "size-9 rounded-md [&_svg]:size-4.5",
        md: "size-11 rounded-md [&_svg]:size-5.5",
        lg: "size-14 rounded-lg [&_svg]:size-7",
      },
      round: { true: "rounded-full" },
    },
    defaultVariants: { tone: "sky", size: "md" },
  },
);

export function IconTile({
  className,
  tone,
  size,
  round,
  ...props
}: React.ComponentProps<"span"> & VariantProps<typeof iconTileVariants>) {
  return (
    <span aria-hidden="true" className={cn(iconTileVariants({ tone, size, round }), className)} {...props} />
  );
}
