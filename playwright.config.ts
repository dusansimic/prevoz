import os from "node:os";
import { defineConfig, devices } from "@playwright/test";

const CI = !!process.env.CI;
const PORT = Number(process.env.E2E_PORT ?? 4173);
const LIVE = process.env.E2E_LIVE === "1";
const BASE_URL = process.env.E2E_BASE_URL;

export default defineConfig({
  testDir: "e2e",
  fullyParallel: true,
  forbidOnly: CI,
  retries: CI ? 2 : 0,
  // Owner rule: leave two CPU cores free on a local machine.
  workers: CI ? undefined : Math.max(1, os.availableParallelism() - 2),
  reporter: [["list"], ["html", { open: "never" }]],
  use: {
    baseURL: BASE_URL ?? `http://localhost:${PORT}`,
    locale: "sr-Latn-RS",
    timezoneId: "Europe/Belgrade",
    trace: "on-first-retry",
  },
  // With E2E_BASE_URL the tests run against a deployed site: no local server.
  webServer: BASE_URL
    ? undefined
    : {
        command: `pnpm exec vite build && pnpm exec vite preview --port ${PORT} --strictPort`,
        url: `http://localhost:${PORT}`,
        reuseExistingServer: !CI,
        timeout: 180_000,
      },
  projects: [
    {
      name: "chromium",
      use: { ...devices["Desktop Chrome"] },
      testIgnore: /live\//,
    },
    {
      name: "mobile",
      use: { ...devices["Pixel 7"] },
      testIgnore: /live\//,
    },
    ...(LIVE
      ? [
          {
            name: "live",
            use: { ...devices["Desktop Chrome"] },
            testMatch: /live\/.*\.spec\.ts/,
          },
        ]
      : []),
  ],
});
