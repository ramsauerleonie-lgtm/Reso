"use client";

import { useId, useTransition } from "react";
import { useTranslations } from "next-intl";
import { useToast } from "@/components/ui/toast";
import { cn } from "@/lib/utils";
import type { ProjectError, ProjectResultState } from "../actions";

/** Native Auswahlliste im Stil der Formularfelder (tastatur- und screenreadertauglich). */
export function SelectField({
  label,
  value,
  onChange,
  options,
  optionalLabel,
  className,
  hint,
}: {
  label: string;
  value: string;
  onChange: (value: string) => void;
  options: { value: string; label: string }[];
  optionalLabel?: string;
  className?: string;
  hint?: string;
}) {
  const id = useId();
  return (
    <div className={cn("flex flex-col gap-1.5", className)}>
      <label htmlFor={id} className="text-small font-medium text-foreground">
        {label}
        {optionalLabel ? <span className="ml-1 font-normal text-muted">({optionalLabel})</span> : null}
      </label>
      <select
        id={id}
        value={value}
        onChange={(e) => onChange(e.target.value)}
        aria-describedby={hint ? `${id}-hint` : undefined}
        className="h-11 w-full rounded-md border border-border-input bg-surface px-3 text-base text-foreground focus-visible:border-accent focus-visible:outline-none focus-visible:ring-3 focus-visible:ring-ring/25"
      >
        {options.map((o) => (
          <option key={o.value} value={o.value}>
            {o.label}
          </option>
        ))}
      </select>
      {hint ? (
        <p id={`${id}-hint`} className="text-caption text-muted">
          {hint}
        </p>
      ) : null}
    </div>
  );
}

/** Führt eine Projekt-Aktion aus und meldet Erfolg/Fehler als Toast. */
export function useProjectAction() {
  const tErr = useTranslations("projects.errors");
  const { toast } = useToast();
  const [pending, startTransition] = useTransition();
  function run<T>(
    action: () => Promise<ProjectResultState<T>>,
    options: { success?: string; onDone?: (data: T | undefined) => void; onError?: (e: ProjectError) => void } = {},
  ) {
    startTransition(async () => {
      const r = await action();
      if (r.ok) {
        if (options.success) toast({ title: options.success, tone: "success" });
        options.onDone?.(r.data);
      } else {
        toast({ title: tErr(r.error), tone: "error" });
        options.onError?.(r.error);
      }
    });
  }
  return { run, pending };
}

/** Datum (YYYY-MM-DD) oder null aus einem Datumsfeld. */
export function dateOrNull(v: string) {
  return /^\d{4}-\d{2}-\d{2}$/.test(v) ? v : null;
}
