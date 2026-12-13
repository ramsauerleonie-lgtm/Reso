/** Main application roles (Master-Prompt §7). Admin sub-groups live in permissions, not here. */
export const ROLES = ["student", "teacher", "parent", "private", "admin"] as const;
export type Role = (typeof ROLES)[number];

export function isRole(value: string): value is Role {
  return (ROLES as readonly string[]).includes(value);
}
