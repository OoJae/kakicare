import type { NextConfig } from "next";

// Monorepo: the single source-of-truth .env lives at repo root, which Next
// does not auto-load. No-op when absent (prod uses real env vars).
try {
  process.loadEnvFile("../../.env");
} catch {
  /* .env optional */
}

const nextConfig: NextConfig = {
  // Internal packages ship TS source directly (no build step) — this line
  // makes the whole no-build workspace strategy work.
  transpilePackages: [
    "@kakicare/agents",
    "@kakicare/adapters",
    "@kakicare/db",
    "@kakicare/shared",
  ],
};

export default nextConfig;
