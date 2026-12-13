"use client";

import { useTranslations } from "next-intl";
import type { ActionState } from "../action-state";

/** Übersetzt Feld- und Formularfehler aus einem ActionState. */
export function useFormMessages(state: ActionState) {
  const t = useTranslations();
  return {
    t,
    fieldError: (key: string) => {
      const code = state.fieldErrors?.[key];
      return code ? t(`validation.${code}` as never) : undefined;
    },
    formError: state.formError ? t(`authErrors.${state.formError}` as never) : undefined,
  };
}
