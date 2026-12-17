import "server-only";
import { isFullyConfigured } from "@/features/auth/server-utils";

/** Demo-Zugang ist nur aktiv, wenn er auf dem Server ausdrücklich eingeschaltet wurde. */
export function isDemoAccessEnabled(): boolean {
  return process.env.DEMO_ACCESS_ENABLED === "true" && isFullyConfigured();
}
