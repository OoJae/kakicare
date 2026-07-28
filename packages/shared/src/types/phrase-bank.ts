import { z } from "zod";

export const PhraseEntrySchema = z.object({
  id: z.string(),
  file: z.string(),
  transcript: z.string(),
  romanization: z.string(),
  translation: z.string(),
  durationMs: z.number().int().nonnegative(),
  /** true until a real recording (human or AI) replaces the silent placeholder. */
  placeholder: z.boolean(),
  /** Honesty flag (DECISIONS H1): clip is AI-generated dialect audio (MMS-TTS-nan), disclosed in demo/deck. */
  ai_generated: z.boolean().optional(),
});
export type PhraseEntry = z.infer<typeof PhraseEntrySchema>;

export const PhraseManifestSchema = z.object({
  version: z.number().int(),
  phrases: z.array(PhraseEntrySchema),
});
export type PhraseManifest = z.infer<typeof PhraseManifestSchema>;
