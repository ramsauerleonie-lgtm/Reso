import { z } from "zod";
import { codeSchemaOfLength, displayNameSchema, emailSchema, usernameSchema } from "./auth";

/**
 * Eingabe-Schemas der Schulverwaltung (Phase 4). Fehlermeldungen sind
 * Schlüssel im Namespace "validation".
 */

export const uuidSchema = z.guid();

export const SCHOOL_TYPES = ["primary", "secondary", "grammar", "vocational", "special_needs", "other"] as const;
export type SchoolType = (typeof SCHOOL_TYPES)[number];

const optionalText = (max: number) => z.string().trim().max(max, "tooLong");

/** Leere Eingabe = kein Datum; sonst ISO-Datum JJJJ-MM-TT. */
const optionalDate = z
  .string()
  .trim()
  .regex(/^(\d{4}-\d{2}-\d{2})?$/, "dateFormat");

export const schoolYearSchema = z
  .string()
  .trim()
  .regex(/^(\d{4}\/\d{2})?$/, "schoolYearFormat");

const classPeriod = {
  startsOn: optionalDate,
  endsOn: optionalDate,
};

function periodValid(data: { startsOn: string; endsOn: string }) {
  return !data.startsOn || !data.endsOn || data.endsOn >= data.startsOn;
}

export const classFormSchema = z
  .object({
    name: z.string().trim().min(1, "required").max(60, "tooLong"),
    gradeLabel: optionalText(20),
    schoolYear: schoolYearSchema,
    ...classPeriod,
  })
  .refine(periodValid, { path: ["endsOn"], message: "endBeforeStart" });

export const createClassSchema = z
  .object({
    schoolId: uuidSchema,
    name: z.string().trim().min(1, "required").max(60, "tooLong"),
    gradeLabel: optionalText(20),
    schoolYear: schoolYearSchema,
    ...classPeriod,
  })
  .refine(periodValid, { path: ["endsOn"], message: "endBeforeStart" });

export const transferClassSchema = z.object({
  name: z.string().trim().min(1, "required").max(60, "tooLong"),
  schoolYear: schoolYearSchema.refine((v) => v.length > 0, "required"),
});

export const schoolFormSchema = z.object({
  name: z.string().trim().min(2, "required").max(120, "tooLong"),
  country: z
    .string()
    .trim()
    .toUpperCase()
    .regex(/^([A-Z]{2})?$/, "countryFormat"),
  city: optionalText(80),
  schoolType: z.union([z.enum(SCHOOL_TYPES), z.literal("")]),
  contactName: optionalText(120),
  contactEmail: z.union([z.literal(""), emailSchema]),
});

/** Ein:e Schüler:in, wie sie eine Lehrkraft anlegt (einzeln oder per Import). */
export const newStudentSchema = z.object({
  displayName: displayNameSchema,
  username: z.union([z.literal(""), usernameSchema]),
});

export const MAX_IMPORT_ROWS = 200;

export const importRequestSchema = z.object({
  classId: uuidSchema,
  source: z.enum(["csv", "xlsx", "manual"]),
  rows: z
    .array(
      z.object({
        row: z.number().int().min(1).max(100000),
        displayName: displayNameSchema,
        username: z.union([z.literal(""), usernameSchema]),
      }),
    )
    .min(1)
    .max(MAX_IMPORT_ROWS),
  /** Zeilen, die schon in der Vorschau verworfen wurden (nur Zeilennummer + Grund). */
  skipped: z
    .array(z.object({ row: z.number().int().min(1).max(100000), code: z.string().regex(/^[a-zA-Z]{2,30}$/) }))
    .max(1000)
    .default([]),
});
export type ImportRequest = z.infer<typeof importRequestSchema>;

export const licenseCodeSchema = codeSchemaOfLength(16);

export const LICENSE_STATUSES = ["active", "suspended", "revoked"] as const;

export const createLicenseSchema = z
  .object({
    productId: uuidSchema,
    holderType: z.enum(["school", "user"]),
    schoolId: z.union([z.literal(""), uuidSchema]),
    userEmail: z.union([z.literal(""), emailSchema]),
    startsOn: optionalDate,
    durationMonths: z.coerce.number().int("numberRange").min(1, "numberRange").max(60, "numberRange"),
    maxSeats: z.union([
      z.literal(""),
      z.coerce.number().int("numberRange").min(1, "numberRange").max(100000, "numberRange"),
    ]),
    purchaseReference: optionalText(120),
    notes: optionalText(1000),
  })
  .refine((d) => d.holderType !== "school" || d.schoolId !== "", { path: ["schoolId"], message: "required" })
  .refine((d) => d.holderType !== "user" || d.userEmail !== "", { path: ["userEmail"], message: "required" });

export const createLicenseCodesSchema = z.object({
  productId: uuidSchema,
  count: z.coerce.number().int("numberRange").min(1, "numberRange").max(100, "numberRange"),
  durationMonths: z.coerce.number().int("numberRange").min(1, "numberRange").max(60, "numberRange"),
  validDays: z.coerce.number().int("numberRange").min(1, "numberRange").max(365, "numberRange"),
  maxSeats: z.union([
    z.literal(""),
    z.coerce.number().int("numberRange").min(1, "numberRange").max(100000, "numberRange"),
  ]),
  purchaseReference: optionalText(120),
});

export const updateLicenseSchema = z.object({
  licenseId: uuidSchema,
  status: z.enum(LICENSE_STATUSES),
  endsOn: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "dateFormat"),
  maxSeats: z.union([
    z.literal(""),
    z.coerce.number().int("numberRange").min(1, "numberRange").max(100000, "numberRange"),
  ]),
  notes: optionalText(1000),
});
