import { FlatCompat } from "@eslint/eslintrc";
import tseslint from "typescript-eslint";

const compat = new FlatCompat({ baseDirectory: import.meta.dirname });

// Single flat config for the whole repo. Deliberately NON-type-aware
// (tsc --noEmit owns type checking; lint stays fast).
const config = [
  {
    ignores: [
      "**/node_modules/**",
      "**/.next/**",
      "**/playwright-report/**",
      "**/test-results/**",
      "packages/db/prisma/migrations/**",
      "scratch/**",
      "**/next-env.d.ts",
    ],
  },
  // Next.js app — the only place Next-specific rules apply
  ...compat
    .extends("next/core-web-vitals", "next/typescript")
    .map((c) => ({ ...c, files: ["apps/web/**/*.{ts,tsx}"] })),
  {
    files: ["apps/web/**/*.{ts,tsx}"],
    settings: { next: { rootDir: "apps/web/" } },
  },
  // Pure-TS workspaces + scripts
  ...tseslint.configs.recommended.map((c) => ({
    ...c,
    files: ["packages/**/*.ts", "apps/worker/**/*.ts", "scripts/**/*.ts"],
  })),
  {
    files: [
      "apps/web/**/*.{ts,tsx}",
      "packages/**/*.ts",
      "apps/worker/**/*.ts",
      "scripts/**/*.ts",
    ],
    rules: {
      "@typescript-eslint/no-unused-vars": [
        "error",
        { argsIgnorePattern: "^_", varsIgnorePattern: "^_" },
      ],
    },
  },
];

export default config;
