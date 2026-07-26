import { z } from "zod";

/** Base app env — adapter provider switches live in @kakicare/adapters. */
export const BaseEnvSchema = z.object({
  DATABASE_URL: z.string().optional(),
  DEMO_MODE: z
    .enum(["true", "false"])
    .default("false")
    .transform((v) => v === "true"),
  /** ISO datetime anchor for deterministic seeding; empty = now. */
  SEED_NOW: z.string().optional(),
});

/** Pass process.env explicitly — shared stays platform-free (no node types). */
export function parseBaseEnv(source: Record<string, string | undefined>) {
  return BaseEnvSchema.parse(source);
}
