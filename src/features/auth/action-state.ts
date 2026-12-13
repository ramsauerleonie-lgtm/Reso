import type { FieldErrors } from "@/lib/validation/auth";

/** Einheitlicher Rückgabewert von Formular-Actions (useActionState). */
export type ActionState = {
  status: "idle" | "error" | "success";
  /** Schlüssel im Namespace "validation" je Feld. */
  fieldErrors?: FieldErrors;
  /** Schlüssel im Namespace "authErrors" für formularweite Fehler. */
  formError?: string;
  /** Schlüssel im Namespace "authSuccess" o. Ä. */
  message?: string;
  /** Eingaben zum Wiederbefüllen (nie Passwörter/PINs). */
  values?: Record<string, string>;
  /** Einmalig anzuzeigende Daten, z. B. ein neu erzeugter Code. */
  data?: Record<string, string>;
};

export const initialActionState: ActionState = { status: "idle" };

export function fail(formError: string, values?: Record<string, string>): ActionState {
  return { status: "error", formError, values };
}
