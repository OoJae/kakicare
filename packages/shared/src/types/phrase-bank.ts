import { z } from "zod";

export const PhraseEntrySchema = z.object({
  id: z.string(),
  file: z.string(),
  transcript: z.string(),
  romanization: z.string(),
  translation: z.string(),
  durationMs: z.number().int().nonnegative(),
  /** true until the real native-speaker recording replaces the placeholder. */
  placeholder: z.boolean(),
});
export type PhraseEntry = z.infer<typeof PhraseEntrySchema>;

export const PhraseManifestSchema = z.object({
  version: z.number().int(),
  phrases: z.array(PhraseEntrySchema),
});
export type PhraseManifest = z.infer<typeof PhraseManifestSchema>;
