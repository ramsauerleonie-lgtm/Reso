import { locale as rootLocale } from "next/root-params";
import { requireRole } from "@/lib/auth/session";
import type { Role } from "@/lib/roles";

/** Serverseitiger Bereichsschutz (zusätzlich zu RLS in der Datenbank). */
export async function RoleGate({ allowed, children }: { allowed: readonly Role[]; children: React.ReactNode }) {
  const locale = await rootLocale();
  await requireRole(locale, allowed);
  return <>{children}</>;
}
