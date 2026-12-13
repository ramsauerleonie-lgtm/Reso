"use client";

import { createBrowserClient } from "@supabase/ssr";
import { getPublicSupabaseEnv } from "@/lib/env";
import type { Database } from "./database.types";

let client: ReturnType<typeof createBrowserClient<Database>> | null = null;

/** Browser-Client (z. B. für Realtime). Sitzung liegt in Cookies, nicht im localStorage. */
export function getSupabaseBrowserClient() {
  const env = getPublicSupabaseEnv();
  if (!env) return null;
  client ??= createBrowserClient<Database>(env.url, env.anonKey);
  return client;
}
