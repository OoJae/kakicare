import { z } from "zod";
import { LANGS, SPOKEN_LANGS } from "./lang";
import { VerdictSchema } from "./verdict";

export const INTENTS = [
  "scam_check",
  "med_query",
  "family_call",
  "checkin_reply",
  "unknown",
] as const;
export type Intent = (typeof INTENTS)[number];

export const IntentSchema = z.object({
  intent: z.enum(INTENTS),
  confidence: z.number().min(0).max(1),
});
export type IntentResult = z.infer<typeof IntentSchema>;

/** Hand-written JSON Schema mirror for LlmClient.jsonSchema. */
export const INTENT_JSON_SCHEMA: Record<string, unknown> = {
  type: "object",
  properties: {
    intent: { type: "string", enum: [...INTENTS] },
    confidence: { type: "number" },
  },
  required: ["intent", "confidence"],
  additionalProperties: false,
};

/**
 * Server-derived TRUSTED context the API layer fetches and injects — kept out
 * of the client-validated AgentEvent union (trust boundary), and out of the
 * agents package's reach into persistence (DECISIONS O1).
 */
export const OrchestratorContextSchema = z.object({
  seniorName: z.string(),
  seniorLang: z.enum(LANGS),
  caregiverName: z.string(),
  nextDose: z
    .object({ medName: z.string(), dose: z.string(), timeLabel: z.string() })
    .optional(),
  recentScamCount: z.number().int().nonnegative().optional(),
});
export type OrchestratorContext = z.infer<typeof OrchestratorContextSchema>;

export const SOURCE_CHANNELS = [
  "sms",
  "whatsapp",
  "paste",
  "voice",
  "screenshot",
] as const;
export type SourceChannel = (typeof SOURCE_CHANNELS)[number];

/** Every inbound thing the Orchestrator can receive (guide §1.2). */
export const AgentEventSchema = z.discriminatedUnion("type", [
  z.object({
    type: z.literal("scam_check_text"),
    seniorId: z.string(),
    text: z.string().min(1),
    channel: z.enum(SOURCE_CHANNELS),
  }),
  z.object({
    type: z.literal("voice_utterance"),
    seniorId: z.string(),
    transcript: z.string().min(1),
    lang: z.enum(SPOKEN_LANGS),
  }),
  z.object({
    type: z.literal("photo"),
    seniorId: z.string(),
    kind: z.enum(["med_label", "message_screenshot"]),
    imageRef: z.string(),
  }),
  z.object({
    type: z.literal("timer_tick"),
    seniorId: z.string(),
    kind: z.enum(["dose_reminder", "daily_checkin"]),
    payload: z.record(z.string(), z.unknown()),
  }),
]);
export type AgentEvent = z.infer<typeof AgentEventSchema>;

/** Side effects the orchestrator asks the API layer to perform. */
export const AgentActionSchema = z.object({
  type: z.enum([
    "log_scam_check",
    "blocklist_add",
    "alert_caregiver",
    "draft_reply",
    "log_dose",
    "suggest_call",
    "log_checkin",
  ]),
  payload: z.record(z.string(), z.unknown()),
});
export type AgentAction = z.infer<typeof AgentActionSchema>;

export const AgentResultSchema = z.object({
  replyText: z.string(),
  replyLang: z.enum(LANGS),
  /** Hokkien phrase-bank clip to play alongside the on-screen text, if any. */
  phraseId: z.string().optional(),
  verdict: VerdictSchema.optional(),
  /** Which specialist handled it — makes the orchestrator visible (DECISIONS D8). */
  intent: z.enum(INTENTS).optional(),
  actions: z.array(AgentActionSchema),
});
export type AgentResult = z.infer<typeof AgentResultSchema>;
