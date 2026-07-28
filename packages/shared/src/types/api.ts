import { z } from "zod";
import { AgentActionSchema, INTENTS, SOURCE_CHANNELS } from "./agent";
import { MOOD_TAGS } from "./checkin";
import { LANGS, SPOKEN_LANGS } from "./lang";
import { DOSE_STATUSES, MedParseSchema } from "./med";
import { VerdictSchema } from "./verdict";

/**
 * API boundary schemas — shared by the web routes, the client UI, the
 * golden-path e2e, and the soak script (one contract, Zod at both ends).
 */

export const ALERT_TYPES = [
  "scam",
  "missed_dose",
  "mood",
  "checkin",
  "missed_call",
] as const;
export type AlertType = (typeof ALERT_TYPES)[number];

export const ALERT_SEVERITIES = ["info", "warning", "urgent"] as const;
export type AlertSeverity = (typeof ALERT_SEVERITIES)[number];

export const ScamCheckRequestSchema = z.object({
  // triple-SMS ≈ 500 chars; 2000 is generous while blocking garbage floods
  text: z.string().trim().min(1).max(2000),
  channel: z.enum(SOURCE_CHANNELS).default("paste"),
});
export type ScamCheckRequest = z.infer<typeof ScamCheckRequestSchema>;

export const ExecutedActionSchema = z.object({
  type: AgentActionSchema.shape.type,
  status: z.enum(["done", "skipped", "failed"]),
  detail: z.string().optional(),
});
export type ExecutedAction = z.infer<typeof ExecutedActionSchema>;

export const ScamCheckResponseSchema = z.object({
  ok: z.boolean(),
  verdict: VerdictSchema,
  replyText: z.string(),
  replyLang: z.enum(LANGS),
  /** Hokkien phrase-bank clip id (e.g. "warn_gov_imp" on HIGH). */
  phraseId: z.string().optional(),
  /** null ⇒ persistence failed — UI must NOT claim actions happened. */
  checkId: z.string().nullable(),
  persisted: z.boolean(),
  caregiverName: z.string(),
  actions: z.array(ExecutedActionSchema),
});
export type ScamCheckResponse = z.infer<typeof ScamCheckResponseSchema>;

export const AlertDTOSchema = z.object({
  id: z.string(),
  type: z.enum(ALERT_TYPES),
  severity: z.enum(ALERT_SEVERITIES),
  title: z.string(),
  body: z.string(),
  read: z.boolean(),
  createdAt: z.string(), // ISO
});
export type AlertDTO = z.infer<typeof AlertDTOSchema>;

export const AlertsResponseSchema = z.object({
  db: z.boolean(),
  alerts: z.array(AlertDTOSchema),
  /** Full unread count — not just the returned slice. */
  unread: z.number().int().nonnegative(),
});
export type AlertsResponse = z.infer<typeof AlertsResponseSchema>;

// ── Phase 2: voice ─────────────────────────────────────────────────

export const AsrResponseSchema = z.object({
  /** false = provider failed / nothing usable — client shows friendly retry. */
  ok: z.boolean(),
  transcript: z.string(),
  confidence: z.number().min(0).max(1),
  lang: z.enum(SPOKEN_LANGS),
});
export type AsrResponse = z.infer<typeof AsrResponseSchema>;

export const TtsQuerySchema = z.object({
  text: z.string().trim().min(1).max(300),
  lang: z.enum(SPOKEN_LANGS),
  voice: z.string().optional(),
});

// ── Phase 2: medication ────────────────────────────────────────────

export const MedLabelResponseSchema = z.discriminatedUnion("ok", [
  z.object({
    ok: z.literal(true),
    parsed: MedParseSchema,
    lines: z.array(z.string()),
  }),
  z.object({
    ok: z.literal(false),
    reason: z.enum([
      "empty_image",
      "too_large",
      "no_text",
      "parse_failed",
      "provider_error",
    ]),
  }),
]);
export type MedLabelResponse = z.infer<typeof MedLabelResponseSchema>;

export const SaveMedicationRequestSchema = MedParseSchema;

export const SaveMedicationResponseSchema = z.object({
  ok: z.boolean(),
  medicationId: z.string().nullable(),
  /** 0 is legal — every upcoming dose already existed. */
  dosesCreated: z.number().int().nonnegative(),
});
export type SaveMedicationResponse = z.infer<typeof SaveMedicationResponseSchema>;

export const DoseTakenResponseSchema = z.object({
  ok: z.boolean(),
  status: z.enum(DOSE_STATUSES).nullable(),
  confirmedAt: z.string().nullable(),
});
export type DoseTakenResponse = z.infer<typeof DoseTakenResponseSchema>;

// ── Phase 3: orchestrator + check-ins ──────────────────────────────

export const OrchestrateRequestSchema = z.object({
  transcript: z.string().trim().min(1).max(2000),
  lang: z.enum(SPOKEN_LANGS),
});

export const OrchestrateResponseSchema = z.object({
  ok: z.boolean(),
  intent: z.enum(INTENTS),
  replyText: z.string(),
  replyLang: z.enum(LANGS),
  phraseId: z.string().optional(),
  /** Present iff intent === scam_check. */
  verdict: VerdictSchema.optional(),
  checkId: z.string().nullable(),
  persisted: z.boolean(),
  caregiverName: z.string(),
  actions: z.array(ExecutedActionSchema),
});
export type OrchestrateResponse = z.infer<typeof OrchestrateResponseSchema>;

export const CheckinRequestSchema = z.object({
  transcript: z.string().trim().min(1).max(2000),
  lang: z.enum(SPOKEN_LANGS),
});

export const CheckinResponseSchema = z.object({
  ok: z.boolean(),
  persisted: z.boolean(),
  moodTag: z.enum(MOOD_TAGS),
  replyText: z.string(),
  replyLang: z.enum(LANGS),
  phraseId: z.string().optional(),
  moodAlertSent: z.boolean(),
});
export type CheckinResponse = z.infer<typeof CheckinResponseSchema>;

export const CheckinPendingResponseSchema = z.object({
  db: z.boolean(),
  pending: z.boolean(),
});
export type CheckinPendingResponse = z.infer<typeof CheckinPendingResponseSchema>;

export const NextReminderResponseSchema = z.object({
  db: z.boolean(),
  reminder: z
    .object({
      doseId: z.string(),
      medName: z.string(),
      dose: z.string(),
      scheduledAt: z.string(), // ISO
      overdueMin: z.number().int().nonnegative(),
      critical: z.boolean(),
      status: z.enum(["pending", "escalated"]),
    })
    .nullable(),
});
export type NextReminderResponse = z.infer<typeof NextReminderResponseSchema>;
