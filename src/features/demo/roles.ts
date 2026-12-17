import { z } from "zod";

export const DEMO_ROLES = ["student", "teacher", "parent", "private_participant"] as const;
export const demoRoleSchema = z.enum(DEMO_ROLES);
export type DemoRole = z.infer<typeof demoRoleSchema>;
