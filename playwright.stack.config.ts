import { defineConfig, devices } from "@playwright/test";

/**
 * Rollen-Durchgänge gegen den lokalen Test-Stapel (scripts/local-stack):
 * echte Datenbank mit Migrationen, RLS und fiktiven QA-Konten, Supabase-Auth/REST nachgebildet.
 *   npm run test:stack
 */
const APP_PORT = Number(process.env.STACK_APP_PORT ?? 3200);
const STACK_PORT = Number(process.env.STACK_PORT ?? 54400);
// Schlüssel sind mit dem festen Test-Geheimnis des lokalen Stapels signiert (keine echten Geheimnisse).
const ANON =
  "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJyb2xlIjoiYW5vbiIsImlzcyI6ImxvY2FsLXN0YWNrIn0.MPfrsNHQSaepnCVZsk2zuzv9RH_rt_BTf0cAUwiQWig";
const SERVICE =
  "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJyb2xlIjoic2VydmljZV9yb2xlIiwiaXNzIjoibG9jYWwtc3RhY2sifQ.5bgyXObbGJp_xzPPiWmHsorqUx_Pbe4k_OMJZYSI5s4";

export default defineConfig({
  testDir: "tests/stack",
  timeout: 240_000,
  expect: { timeout: 15_000 },
  fullyParallel: false,
  workers: 2,
  reporter: [["list"]],
  use: {
    baseURL: `http://localhost:${APP_PORT}`,
    trace: "off",
    locale: "de-DE",
    timezoneId: "Europe/Vienna",
  },
  projects: [
    { name: "desktop", use: { viewport: { width: 1280, height: 800 } } },
    { name: "mobile", testIgnore: /flows\.spec\.ts$/, use: { ...devices["iPhone 14"], browserName: "chromium" } },
  ],
  webServer: [
    {
      command: "bash scripts/local-stack/start.sh",
      url: `http://127.0.0.1:${STACK_PORT}/health`,
      reuseExistingServer: true,
      timeout: 120_000,
      // SIGTERM statt SIGKILL, damit start.sh PostgreSQL stoppt und aufräumt.
      gracefulShutdown: { signal: "SIGTERM", timeout: 10_000 },
      env: { STACK_PORT: String(STACK_PORT) },
    },
    {
      command: `npx next dev -p ${APP_PORT}`,
      url: `http://localhost:${APP_PORT}/de`,
      reuseExistingServer: true,
      timeout: 180_000,
      env: {
        NEXT_DIST_DIR: ".next-stack",
        NEXT_PUBLIC_SITE_URL: `http://localhost:${APP_PORT}`,
        NEXT_PUBLIC_SUPABASE_URL: `http://127.0.0.1:${STACK_PORT}`,
        NEXT_PUBLIC_SUPABASE_ANON_KEY: ANON,
        SUPABASE_SERVICE_ROLE_KEY: SERVICE,
        APP_SECRET: "stack-only-app-secret-0123456789abcdef",
        STUDENT_PASSWORD_PEPPER: "e2e-only-pepper-0123456789abcdef0",
        PRIVATE_CONTENT_KEYS: "e2e:ZTJlLW9ubHktcHJpdmF0ZS1jb250ZW50LWtleS0zMmI=",
        CRON_SECRET: "stack-only-cron-secret-0123456789abcdef",
        PURCHASE_TEST_MODE: "true",
        DEMO_ACCESS_ENABLED: "true",
      },
    },
  ],
});
