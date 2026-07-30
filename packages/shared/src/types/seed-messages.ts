import { z } from "zod";

import { RISKS, SCAM_CATEGORIES } from "./verdict";
import { SOURCE_CHANNELS } from "./agent";

/**
 * Shape of the seed/eval message files (data/seed/*.json). Gates externally
 * authored sets (e.g. the WorkBuddy adversarial set) before they enter the
 * eval harness — principle 4: Zod-validate all external inputs.
 * "call" is not a SourceChannel (nothing ingests calls as text) but eval
 * fixtures may describe call scripts — a02 precedent.
 */
export const SEED_MESSAGE_CHANNELS = [...SOURCE_CHANNELS, "call"] as const;

export const SeedMessageSchema = z.object({
  id: z.string().regex(/^[a-z]\d{2}-[a-z0-9-]+$/, "id must be <letter><nn>-<kebab-slug>"),
  channel: z.enum(SEED_MESSAGE_CHANNELS),
  sender: z.string().trim().min(1),
  text: z.string().min(21).max(500),
  expected: z.object({
    risk: z.enum(RISKS),
    category: z.enum(SCAM_CATEGORIES),
  }),
  note: z.string(), // may be empty in the core set; externally-authored sets require provenance notes (checked at curation)
});
export type SeedMessage = z.infer<typeof SeedMessageSchema>;

export const SeedMessageFileSchema = z.object({
  comment: z.string().includes("fabricated", {
    message: "seed-file comment must carry the 'All numbers/links fabricated' provenance line",
  }),
  messages: z.array(SeedMessageSchema).min(1),
});
export type SeedMessageFile = z.infer<typeof SeedMessageFileSchema>;
