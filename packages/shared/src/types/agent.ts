import { z } from "zod";
import { LANGS, SPOKEN_LANGS } from "./lang";
import { VerdictSchema } from "./verdict";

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
  actions: z.array(AgentActionSchema),
});
export type AgentResult = z.infer<typeof AgentResultSchema>;
