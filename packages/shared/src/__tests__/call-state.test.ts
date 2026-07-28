import { describe, expect, it } from "vitest";
import {
  answerCall,
  deriveCall,
  endCall,
  ENDED_GRACE_MS,
  HEARTBEAT_TIMEOUT_MS,
  heartbeat,
  RING_TIMEOUT_MS,
  startCall,
  type RawCall,
} from "..";

const T0 = 1_000_000;

function ringing(): RawCall {
  const started = startCall(null, "caregiver", T0, "call-1");
  if (!started.ok) throw new Error("unexpected busy");
  return started.raw;
}

describe("call state machine (pure, injected clock)", () => {
  it("start from idle → ringing; start while ringing → busy", () => {
    const raw = ringing();
    expect(deriveCall(raw, T0 + 1000).phase).toBe("ringing");
    const second = startCall(raw, "senior", T0 + 1000, "call-2");
    expect(second.ok).toBe(false);
    if (!second.ok) expect(second.reason).toBe("busy");
  });

  it("callee answers → active; caller cannot answer own call", () => {
    const raw = ringing();
    expect(answerCall(raw, "caregiver", T0 + 2000).ok).toBe(false); // caller
    const answered = answerCall(raw, "senior", T0 + 2000);
    expect(answered.ok).toBe(true);
    if (answered.ok) expect(deriveCall(answered.raw, T0 + 3000).phase).toBe("active");
  });

  it("45s unanswered → missed exactly once (justMissed flag)", () => {
    const raw = ringing();
    const late = deriveCall(raw, T0 + RING_TIMEOUT_MS + 1);
    expect(late.phase).toBe("ended");
    expect(late.raw?.endReason).toBe("missed");
    expect(late.justMissed).toBe(true);
    // re-deriving the transitioned raw does NOT re-flag
    expect(deriveCall(late.raw, T0 + RING_TIMEOUT_MS + 2).justMissed).toBe(false);
  });

  it("answer after the 45s window → not_ringing (race guarded)", () => {
    const raw = ringing();
    const attempt = answerCall(raw, "senior", T0 + RING_TIMEOUT_MS + 1);
    expect(attempt.ok).toBe(false);
  });

  it("declined: callee ends while ringing → declined; caller ends → hangup", () => {
    const declinedEnd = endCall(ringing(), "senior", T0 + 2000, true);
    expect(declinedEnd.raw?.endReason).toBe("declined");
    const cancelEnd = endCall(ringing(), "caregiver", T0 + 2000, false);
    expect(cancelEnd.raw?.endReason).toBe("hangup");
  });

  it("ended state clears to idle after the grace window", () => {
    const ended = endCall(ringing(), "senior", T0 + 2000, true).raw;
    expect(deriveCall(ended, T0 + 2000 + ENDED_GRACE_MS - 1).phase).toBe("ended");
    expect(deriveCall(ended, T0 + 2000 + ENDED_GRACE_MS + 1).phase).toBe("idle");
  });

  it("active call drops when a peer's heartbeat goes stale", () => {
    const answered = answerCall(ringing(), "senior", T0 + 2000);
    if (!answered.ok) throw new Error("unexpected");
    // caregiver keeps polling, senior vanishes
    const beaten = heartbeat(answered.raw, "caregiver", T0 + 2000 + HEARTBEAT_TIMEOUT_MS);
    const derived = deriveCall(beaten, T0 + 2000 + HEARTBEAT_TIMEOUT_MS + 1);
    expect(derived.phase).toBe("ended");
    expect(derived.raw?.endReason).toBe("dropped");
  });

  it("end is idempotent from idle", () => {
    expect(endCall(null, "caregiver", T0, false).raw).toBeNull();
  });

  it("redial during the ended-grace window succeeds (grace renders, never blocks)", () => {
    const ended = endCall(ringing(), "senior", T0 + 2000, true).raw;
    const redial = startCall(ended, "senior", T0 + 3000, "call-2");
    expect(redial.ok).toBe(true);
    if (redial.ok) expect(redial.raw.callId).toBe("call-2");
  });
});
