import { z } from "zod";

export const DOSE_STATUSES = ["pending", "taken", "missed", "escalated"] as const;
export type DoseStatus = (typeof DOSE_STATUSES)[number];

export const HHMM_RE = /^([01]\d|2[0-3]):[0-5]\d$/;

/** Structured output of the med-label parse (Flow B, guide §1.3). */
export const MedParseSchema = z.object({
  drug: z.string().trim().min(1).max(80),
  dose: z.string().trim().min(1).max(40), // "5mg" — display string
  times: z.array(z.string().regex(HHMM_RE, "must be HH:MM 24h")).min(1).max(4),
  frequency: z.string().trim().min(1).max(60), // "daily" — display only
  critical: z.boolean(),
});
export type MedParse = z.infer<typeof MedParseSchema>;

/** Hand-written JSON Schema mirror for LlmClient.jsonSchema. */
export const MED_PARSE_JSON_SCHEMA: Record<string, unknown> = {
  type: "object",
  properties: {
    drug: { type: "string" },
    dose: { type: "string" },
    times: {
      type: "array",
      items: { type: "string", pattern: "^([01]\\d|2[0-3]):[0-5]\\d$" },
      minItems: 1,
      maxItems: 4,
    },
    frequency: { type: "string" },
    critical: { type: "boolean" },
  },
  required: ["drug", "dose", "times", "frequency", "critical"],
  additionalProperties: false,
};
