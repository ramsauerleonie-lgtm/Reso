import { HeartHandshake, Sun, Waves, Zap } from "lucide-react";
import type { Dimension } from "../schemas";

/**
 * Symbole der vier Dimensionen. Farben unterscheiden nur die Dimension – sie
 * drücken nie „gut“ oder „schlecht“ aus (keine Bewertung emotionaler Zustände).
 */
export const DIMENSION_ICONS: Record<
  Dimension,
  React.ComponentType<{ className?: string; "aria-hidden"?: boolean }>
> = {
  energy: Zap,
  calm: Waves,
  connection: HeartHandshake,
  confidence: Sun,
};

export const DIMENSION_TONES: Record<Dimension, "gold" | "sky" | "green" | "navy"> = {
  energy: "gold",
  calm: "sky",
  connection: "green",
  confidence: "navy",
};
