import type { NextConfig } from "next";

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
