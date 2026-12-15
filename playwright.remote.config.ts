import { defineConfig, devices } from "@playwright/test";

/**
 * Rollen-Durchgänge gegen eine BEREITS LAUFENDE App, die mit dem Supabase-Testprojekt verbunden ist
 * (fiktive QA-Konten aus scripts/local-stack/fixtures.sql). Kein Webserver-Start, keine Datenbank-Änderung
 * außer dem, was die Durchgänge selbst lesen.
 *   REMOTE_APP_URL=http://localhost:3300 QA_PASSWORD=… npx playwright test -c playwright.remote.config.ts -g walkthrough
 */
export default defineConfig({
  testDir: "tests/stack",
  testMatch: /walkthrough\.spec\.ts$/,
  timeout: 300_000,
  expect: { timeout: 20_000 },
  fullyParallel: false,
  workers: 2,
  reporter: [["list"]],
  use: {
    baseURL: process.env.REMOTE_APP_URL ?? "http://localhost:3300",
    trace: "off",
    locale: "de-DE",
    timezoneId: "Europe/Vienna",
  },
  projects: [
    { name: "desktop", use: { viewport: { width: 1280, height: 800 } } },
    { name: "mobile", use: { ...devices["iPhone 14"], browserName: "chromium" } },
  ],
});
