"use client";

import { useTransition } from "react";
import { useTranslations } from "next-intl";
import { useToast } from "@/components/ui/toast";
import type { ProjectError, ProjectResultState } from "../actions";

export { SelectField } from "@/components/ui/select-field";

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
