import { z } from "zod";

export const MOOD_TAGS = ["cheerful", "ok", "low"] as const;
export type MoodTag = (typeof MOOD_TAGS)[number];

/** Structured output of the check-in mood tagger (Flow C, guide §1.3). */
export const MoodSchema = z.object({
  moodTag: z.enum(MOOD_TAGS),
  note: z.string().max(200),
});
export type Mood = z.infer<typeof MoodSchema>;

/** Hand-written JSON Schema mirror for LlmClient.jsonSchema. */
export const MOOD_JSON_SCHEMA: Record<string, unknown> = {
  type: "object",
  properties: {
    moodTag: { type: "string", enum: [...MOOD_TAGS] },
    note: { type: "string" },
  },
  required: ["moodTag", "note"],
  additionalProperties: false,
};
