import { defineConfig } from "@playwright/test";

/** End-to-end tests: production build in demo mode (temporary file store) with the fake agent. No network, no keys. */
const PORT = 3300;

export default defineConfig({
  testDir: "e2e",
  workers: 1, // the demo store is one JSON file
  timeout: 90_000,
  expect: { timeout: 15_000 },
  retries: process.env.CI ? 1 : 0,
  use: { baseURL: `http://localhost:${PORT}`, locale: "en-US", viewport: { width: 1300, height: 1000 } },
  webServer: {
    command: `npm run build && npx next start -p ${PORT}`,
    url: `http://localhost:${PORT}/login`,
    timeout: 240_000,
    reuseExistingServer: !process.env.CI,
    env: { ROAMLY_DEMO: "1", ROAMLY_FAKE_AGENT: "1", ANTHROPIC_API_KEY: "" },
  },
});
