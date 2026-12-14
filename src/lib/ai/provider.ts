import "server-only";
import { getAiConfig } from "@/lib/integrations/config";
import { createAnthropicProvider } from "./anthropic";
import type { AiProvider } from "./types";

/** Liefert den konfigurierten Anbieter oder `null` (Standard: aus). */
export function getAiProvider(): AiProvider | null {
  const config = getAiConfig();
  if (!config) return null;
  switch (config.provider) {
    case "anthropic":
      return createAnthropicProvider(config);
    default:
      return null;
  }
}
