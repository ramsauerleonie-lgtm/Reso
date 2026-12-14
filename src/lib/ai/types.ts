/** Austauschbare KI-Schnittstelle. Ohne konfigurierten Anbieter ist die KI vollständig aus. */
export const MODERATION_CATEGORIES = [
  "bullying",
  "insult",
  "discrimination",
  "threat",
  "inappropriate",
  "personal_data",
  "spam",
] as const;
export type ModerationCategory = (typeof MODERATION_CATEGORIES)[number];

export type ChatTurn = { role: "user" | "assistant"; content: string };

export type ChatReply = { kind: "text"; text: string } | { kind: "refused" };

export interface AiProvider {
  /** Eine Antwort im Gespräch. Gespräche werden nirgends gespeichert. */
  chat(input: { system: string; turns: ChatTurn[] }): Promise<ChatReply>;
  /** Nur Kategorien als Hinweis für Menschen – nie eine Entscheidung. */
  classify(text: string): Promise<ModerationCategory[]>;
}

/** Grenzen für einen Gesprächsverlauf (nur im Browser gehalten). */
export const CHAT_LIMITS = { turns: 20, chars: 2000, total: 12000 } as const;
