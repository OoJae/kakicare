import { defineConfig } from "@playwright/test";

// Chromium only — the demo runs on devices we control; multi-browser is bloat.
export default defineConfig({
  testDir: "./e2e",
  retries: 0,
  // specs share one mutable Postgres (demo:reset, dose-now, alerts) — serial only
  workers: 1,
  use: { baseURL: "http://localhost:3210" },
  webServer: {
    command: "pnpm dev",
    url: "http://localhost:3210/api/health",
    reuseExistingServer: true,
    timeout: 120_000,
    // DEMO_MODE: sample picker + deterministic mock-ASR hero transcript.
    // NOTE: with reuseExistingServer, an already-running dev server must
    // itself have DEMO_MODE=true for the voice smoke to pass.
    env: { DEMO_MODE: "true" },
  },
  projects: [
    {
      name: "chromium",
      use: {
        browserName: "chromium",
        // full chromium (new headless), NOT headless-shell — the shell build
        // has no getUserMedia at all (probed: NotSupportedError)
        channel: "chromium",
        // fake mic + camera (tone/pattern generators) + context-level grants
        permissions: ["microphone", "camera"],
        launchOptions: {
          args: [
            "--use-fake-ui-for-media-prompts",
            "--use-fake-device-for-media-stream",
          ],
        },
      },
    },
  ],
});
