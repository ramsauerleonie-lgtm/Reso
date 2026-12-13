import { Skeleton, SkeletonGroup } from "@/components/ui/skeleton";

/** Generic skeleton for a page body while dynamic data streams in. */
export function PageSkeleton({ label }: { label: string }) {
  return (
    <SkeletonGroup label={label} className="page-x mx-auto flex max-w-xl flex-col gap-4 py-6">
      <Skeleton className="h-8 w-2/3" />
      <Skeleton className="h-4 w-1/2" />
      <Skeleton className="h-40 w-full rounded-lg" />
      <Skeleton className="h-16 w-full rounded-lg" />
      <Skeleton className="h-16 w-full rounded-lg" />
    </SkeletonGroup>
  );
}
