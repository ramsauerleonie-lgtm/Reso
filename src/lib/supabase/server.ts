import "server-only";
import { createServerClient } from "@supabase/ssr";
import { cookies } from "next/headers";
import { connection } from "next/server";
import { getPublicSupabaseEnv } from "@/lib/env";
import type { Database } from "./database.types";

export class SupabaseNotConfiguredError extends Error {
  constructor() {
    super("Supabase is not configured");
    this.name = "SupabaseNotConfiguredError";
  }
}

/**
 * Supabase-Client für Server Components, Server Actions und Route Handler.
 * Handelt im Namen der angemeldeten Person – RLS gilt.
 */
export async function createSupabaseServerClient() {
  const env = getPublicSupabaseEnv();
  if (!env) throw new SupabaseNotConfiguredError();
  // Immer zur Anfragezeit (Sitzungsprüfung liest Uhrzeit/Cookies; nie vorab rendern).
  await connection();
  const cookieStore = await cookies();

  return createServerClient<Database>(env.url, env.anonKey, {
    cookies: {
      getAll() {
        return cookieStore.getAll();
      },
      setAll(cookiesToSet) {
        try {
          for (const { name, value, options } of cookiesToSet) cookieStore.set(name, value, options);
        } catch {
          // In Server Components sind Cookies schreibgeschützt; die Auffrischung
          // übernimmt src/proxy.ts.
        }
      },
    },
  });
}
