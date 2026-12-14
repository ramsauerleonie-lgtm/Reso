import "server-only";
import { createSupabaseAdminClient } from "@/lib/supabase/admin";
import { getAiProvider } from "./provider";

/**
 * KI-Hinweis für die Moderation (nach dem Veröffentlichen, im Hintergrund).
 * Die Datenbank gibt den Text nur heraus, wenn die KI-Moderation eingeschaltet ist und
 * die Autor:in ein erwachsenes Nicht-Demo-Konto hat – Schülertexte verlassen die App nie.
 * Ergebnis sind nur Kategorien; Entscheidungen treffen Menschen.
 */
export async function flagCommunityText(type: "post" | "comment", id: string): Promise<void> {
  const provider = getAiProvider();
  if (!provider || !id) return;
  try {
    const admin = createSupabaseAdminClient();
    const { data } = await admin.rpc("ai_moderation_target", { p_type: type, p_id: id });
    const body = data?.[0]?.body;
    if (!body) return;
    const categories = await provider.classify(body);
    if (categories.length > 0) {
      await admin.rpc("record_ai_flags", { p_type: type, p_id: id, p_categories: categories });
    }
  } catch {
    // Ausfall der KI darf die Community nie beeinträchtigen.
  }
}
