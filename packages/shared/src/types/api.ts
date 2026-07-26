import { z } from "zod";
import { AgentActionSchema, SOURCE_CHANNELS } from "./agent";
import { LANGS } from "./lang";
import { VerdictSchema } from "./verdict";

/**
 * API boundary schemas — shared by the web routes, the client UI, the
 * golden-path e2e, and the soak script (one contract, Zod at both ends).
 */

export const ALERT_TYPES = ["scam", "missed_dose", "mood", "checkin"] as const;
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
