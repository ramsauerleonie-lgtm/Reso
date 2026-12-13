import { cva, type VariantProps } from "class-variance-authority";
import { cn } from "@/lib/utils";

/** Small status label, e.g. „Gültiger Zugang“, „Als Nächstes“, „Noch nicht gestartet“. */
export const badgeVariants = cva(
  "inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-caption font-medium leading-none [&_svg]:size-3.5",
  {
    variants: {
      tone: {
        neutral: "bg-surface-muted text-muted",
        success: "bg-success-surface text-success",
        next: "bg-warning-surface text-foreground ring-1 ring-primary/50",
        info: "bg-surface-selected text-foreground",
        danger: "bg-danger-surface text-danger",
        outline: "border border-border bg-surface text-foreground",
      },
    },
    defaultVariants: { tone: "neutral" },
  },
);

export function Badge({
  className,
  tone,
  ...props
}: React.ComponentProps<"span"> & VariantProps<typeof badgeVariants>) {
  return <span className={cn(badgeVariants({ tone }), className)} {...props} />;
}
