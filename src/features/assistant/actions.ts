"use server";

import { z } from "zod";
import { getCurrentUser } from "@/lib/auth/session";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { getAiProvider } from "@/lib/ai/provider";
import { assistantSystemPrompt, CHAT_LIMITS, isValidConversation } from "@/lib/ai/safety";

export type AssistantError = "notAllowed" | "invalidInput" | "limitReached" | "unavailable" | "refused";
export type AssistantResult = { ok: true; text: string } | { ok: false; error: AssistantError };

const turnsSchema = z
  .array(z.object({ role: z.enum(["user", "assistant"]), content: z.string().max(CHAT_LIMITS.chars) }))
  .max(CHAT_LIMITS.turns);

/**
 * Eine Frage an den Assistenten. Der Verlauf liegt nur im Browser; der Server speichert nichts.
 * Freischaltung (Rolle, nur Erwachsene) und Rate-Limit prüft die Datenbank (`ai_chat_begin`).
 * Es werden nie Check-ins, Reflexionen oder andere private Inhalte mitgesendet.
 */
export async function askAssistantAction(input: unknown, locale: string): Promise<AssistantResult> {
  const v = turnsSchema.safeParse(input);
  if (!v.success || !isValidConversation(v.data)) return { ok: false, error: "invalidInput" };
  if (!(await getCurrentUser())) return { ok: false, error: "notAllowed" };
  const provider = getAiProvider();
  if (!provider) return { ok: false, error: "unavailable" };
  const supabase = await createSupabaseServerClient();
  const { error } = await supabase.rpc("ai_chat_begin");
  if (error) return { ok: false, error: error.code === "RS429" ? "limitReached" : "notAllowed" };
  try {
    const reply = await provider.chat({ system: assistantSystemPrompt(locale === "en" ? "en" : "de"), turns: v.data });
    return reply.kind === "text" ? { ok: true, text: reply.text.slice(0, 6000) } : { ok: false, error: "refused" };
  } catch {
    return { ok: false, error: "unavailable" };
  }
}
