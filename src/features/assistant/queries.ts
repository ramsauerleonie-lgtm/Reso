import "server-only";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { getAiConfig } from "@/lib/integrations/config";

/** Assistent nutzbar? Anbieter eingerichtet + Freigabe für die Rolle (Datenbank, nur Erwachsene). */
export async function getAssistantAvailable(): Promise<boolean> {
  if (!getAiConfig()) return false;
  const supabase = await createSupabaseServerClient();
  const { data } = await supabase.rpc("ai_chat_status");
  return data === true;
}
