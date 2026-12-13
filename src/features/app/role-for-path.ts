import type { Role } from "@/lib/roles";

/** Welche Navigation gilt für den aktuellen Pfad? */
export function roleForPath(pathname: string, roles: readonly Role[]): Role {
  const has = (role: Role) => roles.includes(role);
  if (pathname.startsWith("/teach") && has("teacher")) return "teacher";
  if (pathname.startsWith("/family") && has("parent")) return "parent";
  if (pathname.startsWith("/admin") && has("admin")) return "admin";
  if (/^\/(today|checkin|growth|programs|library|progress)(\/|$)/.test(pathname)) {
    if (has("student")) return "student";
    if (has("private")) return "private";
  }
  return roles[0] ?? "private";
}
