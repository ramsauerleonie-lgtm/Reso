import type { MetadataRoute } from "next";
import de from "../../messages/de.json";

/**
 * Web-App-Manifest (PWA). Icons sind aus dem Logo-Platzhalter erzeugt (`npm run icons`),
 * bis die Originaldatei vorliegt. Sprache: Standardsprache Deutsch.
 */
export default function manifest(): MetadataRoute.Manifest {
  return {
    id: "/",
    name: de.meta.title,
    short_name: "RESO",
    description: de.meta.description,
    lang: "de",
    dir: "ltr",
    start_url: "/home",
    scope: "/",
    display: "standalone",
    orientation: "any",
    background_color: "#f5f8fb",
    theme_color: "#f5f8fb",
    categories: ["education"],
    icons: [
      { src: "/icons/icon-192.png", sizes: "192x192", type: "image/png", purpose: "any" },
      { src: "/icons/icon-512.png", sizes: "512x512", type: "image/png", purpose: "any" },
      { src: "/icons/icon-maskable-512.png", sizes: "512x512", type: "image/png", purpose: "maskable" },
    ],
  };
}
