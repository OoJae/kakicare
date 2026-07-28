import { z } from "zod";

export const CALL_ROLES = ["senior", "caregiver"] as const;
export type CallRole = (typeof CALL_ROLES)[number];

export const CALL_PHASES = ["idle", "ringing", "active", "ended"] as const;
export type CallPhase = (typeof CALL_PHASES)[number];

export const CALL_END_REASONS = ["hangup", "declined", "missed", "dropped"] as const;
export type CallEndReason = (typeof CALL_END_REASONS)[number];

/** Server-internal call record (in-memory; see apps/web/src/server/call-state.ts). */
export interface RawCall {
  callId: string;
  caller: CallRole;
  startedAt: number; // epoch ms
  answeredAt: number | null;
  endedAt: number | null;
  endReason: CallEndReason | null;
  lastSeen: Record<CallRole, number>;
}

export const CallActionRequestSchema = z.object({
  role: z.enum(CALL_ROLES),
  /** end only */
  reason: z.enum(["declined"]).optional(),
});
export type CallActionRequest = z.infer<typeof CallActionRequestSchema>;

export const CallRtcSchema = z.object({
  provider: z.enum(["mock", "trtc"]),
  sdkAppId: z.number(),
  userSig: z.string(),
  /** callId doubles as the TRTC room id. */
  roomId: z.string(),
});

export const CallStateDTOSchema = z.object({
  phase: z.enum(CALL_PHASES),
  callId: z.string().nullable(),
  caller: z.enum(CALL_ROLES).nullable(),
  /** Derived from ?role — how the requester relates to the call. */
  youAre: z.enum(["caller", "callee"]).nullable(),
  answeredAt: z.string().nullable(), // ISO
  endReason: z.enum(CALL_END_REASONS).nullable(),
  durationSec: z.number().int().nonnegative().nullable(),
  /** Present only when phase === "active" — the TRTC seam (mock sig today). */
  rtc: CallRtcSchema.nullable(),
});
export type CallStateDTO = z.infer<typeof CallStateDTOSchema>;

export const CallStateResponseSchema = z.object({ state: CallStateDTOSchema });
export const CallActionResponseSchema = z.object({
  ok: z.boolean(),
  reason: z.enum(["busy", "not_ringing"]).optional(),
  state: CallStateDTOSchema,
});
export type CallActionResponse = z.infer<typeof CallActionResponseSchema>;
