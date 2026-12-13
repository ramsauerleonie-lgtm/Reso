import { defineConfig, devices } from "@playwright/test";

const PORT = Number(process.env.E2E_PORT ?? 3100);
const CONFIGURED_PORT = PORT + 1;

/**
 * Zweiter Server im Modus „verbunden“ mit absichtlich unerreichbarer Supabase-Adresse
 * und Wegwerf-Geheimnissen (nur für Tests). Damit lassen sich Formularprüfung,
 * Weiterleitungen und Fehlerpfade ohne echte Datenbank testen.
 */
const CONFIGURED_ENV = {
  NEXT_DIST_DIR: ".next-e2e",
  NEXT_PUBLIC_SUPABASE_URL: "http://127.0.0.1:9",
  NEXT_PUBLIC_SUPABASE_ANON_KEY: "e2e-fake-anon-key-not-a-secret",
  SUPABASE_SERVICE_ROLE_KEY: "e2e-fake-service-key-not-a-secret",
  APP_SECRET: "e2e-only-app-secret-0123456789abcdef",
  STUDENT_PASSWORD_PEPPER: "e2e-only-pepper-0123456789abcdef0",
  PRIVATE_CONTENT_KEYS: "e2e:ZTJlLW9ubHktcHJpdmF0ZS1jb250ZW50LWtleS0zMmI=",
};

export default defineConfig({
  testDir: "tests/e2e",
  timeout: 60_000,
  fullyParallel: true,
  retries: process.env.CI ? 1 : 0,
  reporter: [["list"]],
  use: {
    baseURL: `http://localhost:${PORT}`,
    trace: "off",
    locale: "de-DE",
    timezoneId: "Europe/Vienna",
  },
  projects: [
    {
      name: "mobile",
      testIgnore: /\.configured\.spec\.ts$/,
      use: { ...devices["iPhone 14"], browserName: "chromium" },
    },
    { name: "desktop", testIgnore: /\.configured\.spec\.ts$/, use: { viewport: { width: 1280, height: 800 } } },
    {
      name: "configured",
      testMatch: /\.configured\.spec\.ts$/,
      use: { viewport: { width: 1280, height: 800 }, baseURL: `http://localhost:${CONFIGURED_PORT}` },
    },
  ],
  webServer: [
    {
      command: `npx next dev -p ${PORT}`,
      url: `http://localhost:${PORT}/de`,
      reuseExistingServer: true,
      timeout: 120_000,
    },
    {
      command: `npx next dev -p ${CONFIGURED_PORT}`,
      url: `http://localhost:${CONFIGURED_PORT}/de`,
      env: CONFIGURED_ENV,
      reuseExistingServer: true,
      timeout: 120_000,
    },
  ],
});
