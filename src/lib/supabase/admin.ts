import "server-only";
import { createClient } from "@supabase/supabase-js";
import { getPublicSupabaseEnv } from "@/lib/env";
import { getServerEnv } from "@/lib/env.server";
import type { Database } from "./database.types";
import { SupabaseNotConfiguredError } from "./server";

/**
 * Service-Rollen-Client: umgeht RLS. Nur für eng begrenzte, serverseitige
 * Abläufe verwenden (Schülerkonten anlegen, Codes prüfen, Rate-Limits),
 * niemals mit ungeprüften Eingaben und niemals an Client-Code weitergeben.
 */
export function createSupabaseAdminClient() {
  const env = getPublicSupabaseEnv();
  if (!env) throw new SupabaseNotConfiguredError();
  const { SUPABASE_SERVICE_ROLE_KEY } = getServerEnv();
  return createClient<Database>(env.url, SUPABASE_SERVICE_ROLE_KEY, {
    auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false },
  });
}
