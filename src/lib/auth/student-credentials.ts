import "server-only";
import { createHmac } from "node:crypto";

/** Schülerkonten haben keine echte E-Mail-Adresse (.invalid ist reserviert, RFC 2606). */
export const STUDENT_EMAIL_DOMAIN = "students.reso.invalid";

export function studentEmail(username: string): string {
  return `${username.toLowerCase()}@${STUDENT_EMAIL_DOMAIN}`;
}

export function isStudentEmail(email: string | undefined | null): boolean {
  return !!email && email.toLowerCase().endsWith(`@${STUDENT_EMAIL_DOMAIN}`);
}

/**
 * Das Supabase-Passwort eines Schülerkontos wird aus Konto-ID und PIN
 * abgeleitet. Eine 6-stellige PIN ist allein zu schwach; durch den
 * serverseitigen Pepper kann sie nicht direkt gegen Supabase Auth
 * durchprobiert werden – jeder Versuch läuft über unseren Server und
 * dessen Rate-Limits.
 */
export function deriveStudentPassword(pepper: string, userId: string, pin: string): string {
  return createHmac("sha256", pepper).update(`student:${userId}:${pin}`).digest("base64url");
}
