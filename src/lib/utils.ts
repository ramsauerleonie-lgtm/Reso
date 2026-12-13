import { clsx, type ClassValue } from "clsx";
import { extendTailwindMerge } from "tailwind-merge";

/**
 * tailwind-merge must know our custom font-size tokens; otherwise `text-h1`
 * would be treated as a colour and silently drop `text-foreground` (or vice versa).
 */
const twMerge = extendTailwindMerge({
  extend: {
    classGroups: {
      "font-size": [
        { text: ["caption", "small", "lead", "h3", "h2", "h1", "display"] },
      ],
    },
  },
});

/** Merge Tailwind class names, later classes win. */
export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}
