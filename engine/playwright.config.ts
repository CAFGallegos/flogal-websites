import { defineConfig, devices } from "@playwright/test";

const PORT = 3217;
const DRAFT_PORT = 3218;

export default defineConfig({
  testDir: "./tests/e2e",
  outputDir: "./test-results",
  workers: 2,
  reporter: [["list"]],
  use: { baseURL: `http://localhost:${PORT}` },
  projects: [
    // Everything runs against the default preview: unapproved copy reads [LEGAL PENDING].
    { name: "chromium", testIgnore: /draft\.spec/, use: { ...devices["Desktop Chrome"] } },
    // The same build with ENGINE_SHOW_UNAPPROVED=1: the draft view John and Legal read.
    { name: "draft", testMatch: /draft\.spec/, use: { ...devices["Desktop Chrome"], baseURL: `http://localhost:${DRAFT_PORT}` } },
  ],
  // Tests run against the built output, in preview mode (no real host exists yet).
  webServer: [
    {
      command: `npx next start -p ${PORT}`,
      url: `http://localhost:${PORT}/`,
      reuseExistingServer: false,
      env: { ENGINE_PREVIEW_SITE: "rrtl", NEXT_TELEMETRY_DISABLED: "1" },
    },
    {
      command: `npx next start -p ${DRAFT_PORT}`,
      url: `http://localhost:${DRAFT_PORT}/`,
      reuseExistingServer: false,
      env: { ENGINE_PREVIEW_SITE: "rrtl", ENGINE_SHOW_UNAPPROVED: "1", NEXT_TELEMETRY_DISABLED: "1" },
    },
  ],
});
