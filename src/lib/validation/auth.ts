import { z } from "zod";

/**
 * Gemeinsame Eingabe-Schemas (Client-Vorprüfung und verbindliche Prüfung
 * in Server Actions). Fehlermeldungen sind Schlüssel im Namespace
 * "validation" der Übersetzungsdateien.
 */

export const CODE_ALPHABET = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";

export function normalizeCode(value: string): string {
  return value.toUpperCase().replace(/[^A-Z0-9]/g, "");
}

export const codeSchemaOfLength = (length: number) =>
  z
    .string()
    .transform(normalizeCode)
    .pipe(
      z
        .string()
        .length(length, "codeLength")
        .regex(new RegExp(`^[${CODE_ALPHABET}]+$`), "codeCharacters"),
    );

export const classCodeSchema = codeSchemaOfLength(8);
export const studentCodeSchema = codeSchemaOfLength(10);
export const parentCodeSchema = codeSchemaOfLength(10);
export const invitationCodeSchema = codeSchemaOfLength(12);

export const emailSchema = z.string().trim().toLowerCase().pipe(z.email("emailInvalid").max(254, "emailInvalid"));

export const passwordSchema = z
  .string()
  .min(10, "passwordTooShort")
  .max(128, "passwordTooLong")
  .regex(/[A-Za-zÄÖÜäöüß]/, "passwordNeedsLetter")
  .regex(/\d/, "passwordNeedsDigit");

export const displayNameSchema = z.string().trim().min(1, "required").max(60, "tooLong");

/** Benutzername für Schüler:innen: kein Klarname nötig, klein, 3–24 Zeichen. */
export const usernameSchema = z
  .string()
  .trim()
  .toLowerCase()
  .regex(/^[a-z0-9][a-z0-9_.-]{2,23}$/, "usernameInvalid");

function isTrivialPin(pin: string): boolean {
  if (/^(\d)\1+$/.test(pin)) return true;
  const ascending = "0123456789012345";
  const descending = "9876543210987654";
  return ascending.includes(pin) || descending.includes(pin);
}

export const pinSchema = z
  .string()
  .regex(/^\d{6}$/, "pinFormat")
  .refine((pin) => !isTrivialPin(pin), "pinTooSimple");

/** Bestätigungsfeld prüfen, auch wenn andere Felder noch Fehler haben. */
function matches(field: string, confirm: string, message: string) {
  const check = (data: Record<string, unknown>) => data[field] === data[confirm];
  const params: { path: PropertyKey[]; message: string; when: (payload: { value: unknown }) => boolean } = {
    path: [confirm],
    message,
    when: (payload) => {
      const value = payload.value as Record<string, unknown> | undefined;
      return typeof value?.[field] === "string" && typeof value?.[confirm] === "string";
    },
  };
  return [check, params] as [typeof check, typeof params];
}

export const SIGNUP_ROLES = ["parent", "private_participant", "teacher"] as const;
export type SignupRole = (typeof SIGNUP_ROLES)[number];

export const loginSchema = z.object({
  email: emailSchema,
  password: z.string().min(1, "required").max(128, "passwordTooLong"),
});

export const registerSchema = z
  .object({
    displayName: displayNameSchema,
    email: emailSchema,
    password: passwordSchema,
    passwordConfirm: z.string(),
    signupRole: z.enum(SIGNUP_ROLES),
    acceptTerms: z.literal("on", { error: "acceptRequired" }),
  })
  .refine(...matches("password", "passwordConfirm", "passwordMismatch"));

export const forgotPasswordSchema = z.object({ email: emailSchema });

export const resetPasswordSchema = z
  .object({ password: passwordSchema, passwordConfirm: z.string() })
  .refine(...matches("password", "passwordConfirm", "passwordMismatch"));

export const studentLoginSchema = z.object({
  username: usernameSchema,
  pin: z.string().regex(/^\d{6}$/, "pinFormat"),
});

export const studentProfileSchema = z
  .object({
    alias: displayNameSchema,
    username: usernameSchema,
    pin: pinSchema,
    pinConfirm: z.string(),
  })
  .refine(...matches("pin", "pinConfirm", "pinMismatch"));

export const studentResetPinSchema = z
  .object({ code: studentCodeSchema, pin: pinSchema, pinConfirm: z.string() })
  .refine(...matches("pin", "pinConfirm", "pinMismatch"));

/** Nur relative, app-interne Weiterleitungsziele erlauben (kein Open Redirect). */
export function safeNextPath(value: string | null | undefined, fallback = "/"): string {
  if (!value || !value.startsWith("/") || value.startsWith("//") || value.includes("\\")) return fallback;
  if (/[\u0000-\u001f]/.test(value)) return fallback;
  return value;
}

export type FieldErrors = Record<string, string>;

/** Zod-Fehler → { feld: schlüssel } (erster Fehler je Feld). */
export function toFieldErrors(error: z.ZodError): FieldErrors {
  const result: FieldErrors = {};
  for (const issue of error.issues) {
    const key = issue.path.join(".") || "_form";
    if (!(key in result)) result[key] = issue.message;
  }
  return result;
}
