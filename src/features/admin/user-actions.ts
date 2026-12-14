"use server";

import { refresh } from "next/cache";
import { z } from "zod";
import { getCurrentUser } from "@/lib/auth/session";
import { DB_ROLE_KEYS } from "@/lib/roles";
import { createSupabaseServerClient } from "@/lib/supabase/server";

/**
 * Benutzerverwaltung und Einstellungen. Rechte (`users.manage_roles`, `settings.manage`),
 * Selbstschutz (eigene Rollen/eigenes Konto) und Protokoll liegen in der Datenbank.
 */

export type AdminError = "notAllowed" | "invalidInput" | "notFound" | "duplicate" | "generic";
export type AdminResult = { ok: true } | { ok: false; error: AdminError };

function dbError(code?: string): AdminError {
  if (code === "42501") return "notAllowed";
  if (code === "22023" || code === "23514") return "invalidInput";
  if (code === "P0002") return "notFound";
  if (code === "23505") return "duplicate";
  return "generic";
}

async function call(fn: string, args: Record<string, unknown>): Promise<AdminResult> {
  if (!(await getCurrentUser())) return { ok: false, error: "notAllowed" };
  const supabase = await createSupabaseServerClient();
  const { error } = await (
    supabase.rpc as unknown as (f: string, a: Record<string, unknown>) => Promise<{ error: { code?: string } | null }>
  )(fn, args);
  if (error) return { ok: false, error: dbError(error.code) };
  refresh();
  return { ok: true };
}

const accessSchema = z.object({ userId: z.uuid(), enabled: z.boolean(), reason: z.string().trim().min(3).max(500) });

export async function setAccountAccessAction(input: z.input<typeof accessSchema>): Promise<AdminResult> {
  const v = accessSchema.safeParse(input);
  if (!v.success) return { ok: false, error: "invalidInput" };
  return call("admin_set_account_access", {
    p_user: v.data.userId,
    p_enabled: v.data.enabled,
    p_reason: v.data.reason,
  });
}

const grantSchema = z.object({
  userId: z.uuid(),
  role: z.enum(DB_ROLE_KEYS).exclude(["student"]),
  schoolId: z.uuid().nullable(),
});

export async function grantRoleAction(input: z.input<typeof grantSchema>): Promise<AdminResult> {
  const v = grantSchema.safeParse(input);
  if (!v.success) return { ok: false, error: "invalidInput" };
  if (v.data.role === "school_admin" && !v.data.schoolId) return { ok: false, error: "invalidInput" };
  return call("admin_grant_role", {
    p_user: v.data.userId,
    p_role: v.data.role,
    p_school: v.data.role === "school_admin" ? v.data.schoolId : null,
  });
}

export async function revokeRoleAction(userRoleId: string): Promise<AdminResult> {
  const v = z.uuid().safeParse(userRoleId);
  if (!v.success) return { ok: false, error: "invalidInput" };
  return call("admin_revoke_role", { p_user_role_id: v.data });
}

const POINT_KEYS = ["content", "module", "goal", "project_task", "project"] as const;
const settingsSchema = z.object({
  weeklyGoal: z.number().int().min(1).max(50),
  points: z.object(
    Object.fromEntries(POINT_KEYS.map((k) => [k, z.number().int().min(0).max(100)])) as Record<
      (typeof POINT_KEYS)[number],
      z.ZodNumber
    >,
  ),
});

export async function saveSettingsAction(input: z.input<typeof settingsSchema>): Promise<AdminResult> {
  const v = settingsSchema.safeParse(input);
  if (!v.success) return { ok: false, error: "invalidInput" };
  const goal = await call("admin_set_setting", { p_key: "learning.weekly_goal", p_value: v.data.weeklyGoal });
  if (!goal.ok) return goal;
  return call("admin_set_setting", { p_key: "growth.points", p_value: v.data.points });
}
