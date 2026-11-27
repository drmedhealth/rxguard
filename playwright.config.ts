import { defineConfig, devices } from "@playwright/test";

/** Smoke tests run against the static export served from `out/`. */
export default defineConfig({
  testDir: "./e2e",
  timeout: 30_000,
  retries: process.env.CI ? 1 : 0,
  reporter: process.env.CI ? "github" : "list",
  use: {
    baseURL: "http://localhost:4791",
    trace: "retain-on-failure",
  },
  projects: [{ name: "chromium", use: { ...devices["Desktop Chrome"] } }],
  webServer: {
    command: "npx serve out -l 4791",
    url: "http://localhost:4791",
    reuseExistingServer: false,
    timeout: 60_000,
  },
});
