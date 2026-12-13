/** Main application roles (Master-Prompt §7) – they select navigation and home area. */
export const ROLES = ["student", "teacher", "parent", "private", "admin"] as const;
export type Role = (typeof ROLES)[number];

export function isRole(value: string): value is Role {
  return (ROLES as readonly string[]).includes(value);
}

/** Role keys stored in the database (`public.roles`). */
export const ADMIN_ROLE_KEYS = [
  "super_admin",
  "content_manager",
  "support",
  "moderator",
  "school_admin",
  "license_manager",
] as const;
export type AdminRoleKey = (typeof ADMIN_ROLE_KEYS)[number];
export const DB_ROLE_KEYS = ["student", "teacher", "parent", "private_participant", ...ADMIN_ROLE_KEYS] as const;
export type DbRoleKey = (typeof DB_ROLE_KEYS)[number];

export function isAdminRoleKey(key: string): key is AdminRoleKey {
  return (ADMIN_ROLE_KEYS as readonly string[]).includes(key);
}

/** Maps database role keys to the app roles a person may use (ordered by priority). */
export function toAppRoles(keys: readonly string[]): Role[] {
  const set = new Set(keys);
  const roles: Role[] = [];
  if (keys.some(isAdminRoleKey)) roles.push("admin");
  if (set.has("teacher")) roles.push("teacher");
  if (set.has("parent")) roles.push("parent");
  if (set.has("private_participant")) roles.push("private");
  if (set.has("student")) roles.push("student");
  return roles;
}
