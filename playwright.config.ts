import { defineConfig, devices } from "@playwright/test";

/**
 * Playwright config for the e2e user-guide suite.
 *
 * The suite is self-contained: e2e/global-setup.ts boots a throwaway
 * embedded Postgres + a dev server on port 3100 (never the docker DB or a
 * dev server on 3000); e2e/global-teardown.ts destroys both.
 *
 * baseURL uses `localhost` (not 127.0.0.1): session cookies are `secure:
 * true`, and Chrome treats localhost as a secure context.
 */
export const E2E_APP_PORT = 3100;

export default defineConfig({
  testDir: "./e2e",
  globalSetup: "./e2e/global-setup.ts",
  globalTeardown: "./e2e/global-teardown.ts",
  outputDir: "./test-results",
  fullyParallel: false,
  workers: 1,
  retries: 0,
  timeout: 180_000,
  expect: {
    timeout: 15_000,
  },
  reporter: [["list"]],
  use: {
    baseURL: `http://localhost:${E2E_APP_PORT}`,
    viewport: { width: 1280, height: 1000 },
    // The app treats every date as UTC; keep the browser on the same clock
    // as the server and DB so date inputs and month buckets agree.
    timezoneId: "UTC",
  },
  projects: [
    {
      name: "chromium",
      use: {
        ...devices["Desktop Chrome"],
        viewport: { width: 1280, height: 1000 },
      },
    },
  ],
});
