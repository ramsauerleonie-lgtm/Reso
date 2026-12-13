import { MountainScene } from "@/components/illustrations/scenes";
import { cn } from "@/lib/utils";

/**
 * Frame for public / auth screens. Mobile: single column (boards 01/02).
 * Desktop: content column on the left, calm mountain panel on the right.
 */
export function PublicLayout({
  children,
  className,
  top,
}: {
  children: React.ReactNode;
  className?: string;
  /** Slot for back button / language switcher row. */
  top?: React.ReactNode;
}) {
  return (
    <div className="flex min-h-dvh bg-surface">
      <div className="flex min-h-dvh w-full flex-col lg:w-[min(36rem,50%)]">
        {top ? (
          <div className="page-x flex min-h-14 items-center justify-between pt-[max(var(--safe-top),0.75rem)]">
            {top}
          </div>
        ) : null}
        <main
          id="main"
          className={cn(
            "page-x mx-auto flex w-full max-w-md flex-1 flex-col pb-[max(var(--safe-bottom),1.5rem)]",
            className,
          )}
        >
          {children}
        </main>
      </div>
      <div className="relative hidden flex-1 lg:block" aria-hidden>
        <MountainScene withSun className="absolute inset-0" />
      </div>
    </div>
  );
}
