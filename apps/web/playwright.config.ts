import { defineConfig } from "@playwright/test";

// Chromium only — the demo runs on devices we control; multi-browser is bloat.
export default defineConfig({
  testDir: "./e2e",
  retries: 0,
  use: { baseURL: "http://localhost:3210" },
  webServer: {
    command: "pnpm dev",
    url: "http://localhost:3210/api/health",
    reuseExistingServer: true,
    timeout: 120_000,
  },
  projects: [{ name: "chromium", use: { browserName: "chromium" } }],
});
