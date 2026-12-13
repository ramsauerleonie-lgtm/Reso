import { cn } from "@/lib/utils";

type CardProps = React.ComponentProps<"div"> & {
  /** Highlighted (e.g. current module): navy border as in board 04 #4. */
  active?: boolean;
  /** Muted (e.g. locked module). */
  muted?: boolean;
  padded?: boolean;
};

export function Card({ className, active, muted, padded = true, ...props }: CardProps) {
  return (
    <div
      data-slot="card"
      className={cn(
        "rounded-lg border bg-surface shadow-card",
        active ? "border-accent border-[1.5px]" : "border-border",
        muted && "bg-surface-muted/60 shadow-none",
        padded && "p-4",
        className,
      )}
      {...props}
    />
  );
}

export function CardTitle({ className, ...props }: React.ComponentProps<"h3">) {
  return <h3 className={cn("text-h3 font-semibold text-foreground", className)} {...props} />;
}

export function CardDescription({ className, ...props }: React.ComponentProps<"p">) {
  return <p className={cn("text-small text-muted", className)} {...props} />;
}
