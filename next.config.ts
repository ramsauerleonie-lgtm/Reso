import type { NextConfig } from "next";
import createNextIntlPlugin from "next-intl/plugin";

const withNextIntl = createNextIntlPlugin("./src/i18n/request.ts");

const securityHeaders = [
  { key: "X-Content-Type-Options", value: "nosniff" },
  { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
  { key: "X-Frame-Options", value: "DENY" },
  { key: "Permissions-Policy", value: "camera=(self), microphone=(), geolocation=()" },
  { key: "Cross-Origin-Opener-Policy", value: "same-origin" },
  // Ohne Skript-Regeln (Next.js setzt Inline-Skripte); schützt vor Einbettung, fremden Formularzielen, Plugins.
  {
    key: "Content-Security-Policy",
    value: "frame-ancestors 'none'; base-uri 'self'; form-action 'self'; object-src 'none'",
  },
  // Nur über HTTPS wirksam (Browser ignorieren den Header bei http://localhost).
  { key: "Strict-Transport-Security", value: "max-age=63072000; includeSubDomains" },
  // Interne Anwendung: nicht in Suchmaschinen aufnehmen.
  { key: "X-Robots-Tag", value: "noindex, nofollow" },
];

const noStore = [{ key: "Cache-Control", value: "no-cache, no-store, must-revalidate" }];

const nextConfig: NextConfig = {
  // Eigener Build-Ordner für den zweiten E2E-Server (Modus „verbunden“ mit Test-Konfiguration).
  distDir: process.env.NEXT_DIST_DIR || ".next",
  // Für Selbst-Hosting (Docker): NEXT_OUTPUT=standalone erzeugt .next/standalone/server.js.
  output: process.env.NEXT_OUTPUT === "standalone" ? "standalone" : undefined,
  cacheComponents: true,
  partialPrefetching: true,
  poweredByHeader: false,
  devIndicators: false,
  turbopack: {
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
  async headers() {
    return [
      { source: "/:path*", headers: securityHeaders },
      // Service Worker und Offline-Seite immer frisch laden (Updates sofort sichtbar).
      { source: "/sw.js", headers: noStore },
      { source: "/offline.html", headers: noStore },
    ];
  },
};

export default withNextIntl(nextConfig);
