import { defineConfig } from "vitest/config";

// Single root config, single process. `pnpm test` = unit + eval-on-mock only
// (no network, no credentials). Playwright lives behind `pnpm test:e2e`.
export default defineConfig({
  test: {
    environment: "node",
    include: [
      "packages/**/*.{test,eval}.ts",
      "apps/worker/**/*.test.ts",
    ],
  },
});
