import { Users } from "lucide-react";
import { ProgramScene, type SceneKey } from "@/components/illustrations/scenes";
import { Progress } from "@/components/ui/progress";
import { cn } from "@/lib/utils";

type ProgramCardProps = {
  title: string;
  scene: SceneKey;
  audience: string;
  progress?: { value: number; label: string };
  /** "row" = cover left (board 04 #1); "banner" = text over full-bleed cover (board 04 #2). */
  layout?: "row" | "banner";
  className?: string;
};

export function ProgramCard({ title, scene, audience, progress, layout = "row", className }: ProgramCardProps) {
  if (layout === "banner") {
    return (
      <div className={cn("relative h-32 overflow-hidden rounded-lg border border-border shadow-card", className)}>
        <ProgramScene scene={scene} className="absolute inset-0" withSun={scene === "mountains"} sunPosition="right" />
        <div className="relative flex h-full flex-col items-start justify-between bg-linear-to-r from-surface/95 via-surface/70 to-transparent p-4">
          <span className="max-w-[60%] text-base font-semibold text-foreground">{title}</span>
          <span className="inline-flex items-center gap-1.5 rounded-md bg-surface/95 px-2 py-1 text-caption text-body">
            <Users aria-hidden className="size-3.5 text-[color:var(--rv-gold-strong)]" />
            {audience}
          </span>
        </div>
      </div>
    );
  }
  return (
    <div className={cn("flex overflow-hidden rounded-lg border border-border bg-surface shadow-card", className)}>
      <ProgramScene scene={scene} className="h-auto min-h-24 w-28 shrink-0" withSun={scene === "mountains"} />
      <div className="flex min-w-0 flex-1 flex-col justify-center gap-2 p-3.5">
        <span className="text-base font-semibold text-foreground">{title}</span>
        <span className="inline-flex w-fit items-center gap-1.5 rounded-md border border-border px-2 py-1 text-caption text-body">
          <Users aria-hidden className="size-3.5 text-[color:var(--rv-gold-strong)]" />
          {audience}
        </span>
        {progress ? (
          <div className="flex items-center gap-2">
            <Progress value={progress.value} label={progress.label} className="flex-1" />
            <span className="tabular text-caption text-body">{progress.value} %</span>
          </div>
        ) : null}
      </div>
    </div>
  );
}
