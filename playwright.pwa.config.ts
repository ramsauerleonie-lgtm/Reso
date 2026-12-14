import { defineConfig, devices } from "@playwright/test";

/**
 * PWA-Prüfung gegen einen Produktions-Build (der Service Worker registriert sich nur dort).
 * Aufruf: npm run test:pwa -- --trace off
 */
const PORT = Number(process.env.PWA_PORT ?? 3300);

export default defineConfig({
  testDir: "./tests/pwa",
  fullyParallel: false,
  workers: 1,
  reporter: [["list"]],
  use: { baseURL: `http://localhost:${PORT}`, locale: "de-DE", ...devices["Pixel 7"] },
  webServer: {
    command: `npx next build && npx next start -p ${PORT}`,
    url: `http://localhost:${PORT}/de`,
    env: { NEXT_DIST_DIR: ".next-pwa" },
    reuseExistingServer: false,
    timeout: 600_000,
  },
});
