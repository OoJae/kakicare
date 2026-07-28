import type { CallEndReason, CallPhase, CallRole, RawCall } from "../types/call";

/**
 * Pure call state machine (Flow D). All timeouts are computed LAZILY on read
 * (the reminders-freshness-window trick) — no setTimeout bookkeeping, fully
 * unit-testable with an injected clock.
 */

export const RING_TIMEOUT_MS = 45_000;
export const ENDED_GRACE_MS = 6_000; // both pollers get to render "Call ended"
export const HEARTBEAT_TIMEOUT_MS = 12_000; // active peer unseen this long → dropped

export interface Derived {
  raw: RawCall | null; // possibly transitioned (missed/dropped) or cleared (grace elapsed)
  phase: CallPhase;
  /** True exactly once: this derivation performed the ringing→missed transition. */
  justMissed: boolean;
}

export function deriveCall(raw: RawCall | null, now: number): Derived {
  if (!raw) return { raw: null, phase: "idle", justMissed: false };

  if (raw.endedAt !== null) {
    if (now - raw.endedAt > ENDED_GRACE_MS) {
      return { raw: null, phase: "idle", justMissed: false };
    }
    return { raw, phase: "ended", justMissed: false };
  }

  if (raw.answeredAt === null) {
    if (now - raw.startedAt > RING_TIMEOUT_MS) {
      return {
        raw: { ...raw, endedAt: now, endReason: "missed" },
        phase: "ended",
        justMissed: true,
      };
    }
    return { raw, phase: "ringing", justMissed: false };
  }

  const peerUnseen = (Object.entries(raw.lastSeen) as [CallRole, number][]).some(
    ([, seen]) => now - seen > HEARTBEAT_TIMEOUT_MS,
  );
  if (peerUnseen) {
    return {
      raw: { ...raw, endedAt: now, endReason: "dropped" },
      phase: "ended",
      justMissed: false,
    };
  }
  return { raw, phase: "active", justMissed: false };
}

export type StartResult =
  | { ok: true; raw: RawCall }
  | { ok: false; reason: "busy"; raw: RawCall | null };

export function startCall(
  current: RawCall | null,
  role: CallRole,
  now: number,
  callId: string,
): StartResult {
  const derived = deriveCall(current, now);
  // "ended" within the grace window never blocks a redial — the grace exists
  // so pollers can RENDER "call ended", not to make the line busy.
  if (derived.phase !== "idle" && derived.phase !== "ended") {
    return { ok: false, reason: "busy", raw: derived.raw };
  }
  return {
    ok: true,
    raw: {
      callId,
      caller: role,
      startedAt: now,
      answeredAt: null,
      endedAt: null,
      endReason: null,
      lastSeen: { senior: now, caregiver: now },
    },
  };
}

export type AnswerResult =
  | { ok: true; raw: RawCall }
  | { ok: false; reason: "not_ringing"; raw: RawCall | null };

export function answerCall(
  current: RawCall | null,
  role: CallRole,
  now: number,
): AnswerResult {
  const derived = deriveCall(current, now);
  if (derived.phase !== "ringing" || !derived.raw || derived.raw.caller === role) {
    return { ok: false, reason: "not_ringing", raw: derived.raw };
  }
  return {
    ok: true,
    raw: {
      ...derived.raw,
      answeredAt: now,
      lastSeen: { ...derived.raw.lastSeen, [role]: now },
    },
  };
}

/** Idempotent: ending an idle/ended call is ok (this is the e2e/rehearsal reset). */
export function endCall(
  current: RawCall | null,
  role: CallRole,
  now: number,
  declined: boolean,
): { raw: RawCall | null } {
  const derived = deriveCall(current, now);
  if (derived.phase === "idle" || derived.phase === "ended") return { raw: derived.raw };
  const raw = derived.raw!;
  const endReason: CallEndReason =
    declined && raw.answeredAt === null && raw.caller !== role ? "declined" : "hangup";
  return { raw: { ...raw, endedAt: now, endReason } };
}

export function heartbeat(current: RawCall | null, role: CallRole, now: number): RawCall | null {
  if (!current || current.endedAt !== null) return current;
  return { ...current, lastSeen: { ...current.lastSeen, [role]: now } };
}
