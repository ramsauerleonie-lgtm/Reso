import "server-only";
import { z } from "zod";

const serverSchema = z.object({
  SUPABASE_SERVICE_ROLE_KEY: z.string().min(20),
  APP_SECRET: z.string().min(32),
  STUDENT_PASSWORD_PEPPER: z.string().min(32),
});

export type ServerEnv = z.infer<typeof serverSchema>;

/** Serverseitige Geheimnisse. Wirft, wenn sie fehlen – nur dort aufrufen, wo sie gebraucht werden. */
export function getServerEnv(): ServerEnv {
  const parsed = serverSchema.safeParse({
    SUPABASE_SERVICE_ROLE_KEY: process.env.SUPABASE_SERVICE_ROLE_KEY,
    APP_SECRET: process.env.APP_SECRET,
    STUDENT_PASSWORD_PEPPER: process.env.STUDENT_PASSWORD_PEPPER,
  });
  if (!parsed.success) {
    const missing = parsed.error.issues.map((issue) => issue.path.join(".")).join(", ");
    throw new Error(`Server configuration incomplete: ${missing}`);
  }
  return parsed.data;
}

export function isServerConfigured(): boolean {
  try {
    getServerEnv();
    return true;
  } catch {
    return false;
  }
}
