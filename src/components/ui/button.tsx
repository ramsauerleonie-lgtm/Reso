import { Slot } from "radix-ui";
import { cva, type VariantProps } from "class-variance-authority";
import { cn } from "@/lib/utils";
import { Spinner } from "./spinner";

/**
 * Button hierarchy (CLAUDE.md / Master-Prompt §5):
 * - primary (gold): sign-in, registration, code checks, activation, admin saves
 * - accent (navy): start learning, audio, exercises, save check-in, publish posts
 * - secondary: white + thin navy border
 * - destructive: white + red border, always paired with a confirmation dialog
 */
export const buttonVariants = cva(
  [
    "relative inline-flex select-none items-center justify-center gap-2 whitespace-nowrap font-medium",
    "transition-[background-color,border-color,color,box-shadow,transform] duration-150",
    "focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring",
    "active:scale-[0.985] disabled:pointer-events-none disabled:opacity-50",
    "[&_svg]:pointer-events-none [&_svg]:shrink-0",
  ],
  {
    variants: {
      variant: {
        primary: "bg-primary text-primary-foreground hover:bg-primary-hover shadow-[0_1px_0_rgb(0_0_0/0.04)]",
        accent: "bg-accent text-accent-foreground hover:bg-accent-hover",
        secondary:
          "border border-accent bg-surface text-foreground hover:bg-surface-selected",
        destructive:
          "border border-danger bg-surface text-danger hover:bg-danger-surface",
        ghost: "text-foreground hover:bg-surface-muted",
        link: "text-foreground underline-offset-4 hover:underline",
      },
      size: {
        lg: "h-13 rounded-md px-6 text-lead [&_svg]:size-5",
        md: "h-11 rounded-md px-5 text-base [&_svg]:size-5",
        sm: "h-9 rounded-sm px-3.5 text-small [&_svg]:size-4",
        icon: "size-11 rounded-full [&_svg]:size-5",
      },
      block: { true: "w-full" },
    },
    compoundVariants: [{ variant: "link", class: "h-auto px-1 py-2" }],
    defaultVariants: { variant: "primary", size: "md" },
  },
);

export type ButtonProps = React.ComponentProps<"button"> &
  VariantProps<typeof buttonVariants> & {
    asChild?: boolean;
    loading?: boolean;
    /** Accessible text announced while loading. */
    loadingLabel?: string;
  };

export function Button({
  className,
  variant,
  size,
  block,
  asChild = false,
  loading = false,
  loadingLabel,
  disabled,
  children,
  ...props
}: ButtonProps) {
  const Comp = asChild ? Slot.Root : "button";
  return (
    <Comp
      data-slot="button"
      data-variant={variant ?? "primary"}
      className={cn(buttonVariants({ variant, size, block }), className)}
      disabled={asChild ? undefined : disabled || loading}
      aria-busy={loading || undefined}
      {...props}
    >
      {loading && !asChild ? (
        <>
          <Spinner className="absolute" label={loadingLabel} />
          <span className="invisible inline-flex items-center gap-2">{children}</span>
        </>
      ) : (
        children
      )}
    </Comp>
  );
}
