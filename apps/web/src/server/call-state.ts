import { randomUUID } from "node:crypto";
import { adapterEnv, getRtcTokenProvider } from "@kakicare/adapters";
import { prisma } from "@kakicare/db";
import {
  answerCall,
  deriveCall,
  endCall,
  heartbeat,
  startCall,
  type CallActionResponse,
  type CallRole,
  type CallStateDTO,
  type RawCall,
} from "@kakicare/shared";
import { getDemoPersona } from "./demo-persona";

/**
 * In-memory call signaling (DECISIONS C1): module singleton stashed on
 * globalThis (the Prisma-client HMR pattern). CONSTRAINT: single server
 * instance only — true for dev and the single-VM deploy; the escape hatch is
 * a CallSession table behind the same route contract. Ephemeral by design:
 * restart ⇒ idle, which is the correct post-restart answer.
 */

interface CallStore {
  raw: RawCall | null;
  /** Minted lazily per role per call — the TRTC seam (mock sig today). */
  sigs: Partial<Record<CallRole, CallStateDTO["rtc"]>>;
  missedAlertWritten: boolean;
}

const store = globalThis as unknown as { __kakiCall?: CallStore };
const state = (): CallStore =>
  (store.__kakiCall ??= { raw: null, sigs: {}, missedAlertWritten: false });

/** Senior→caregiver missed calls get an info alert (DECISIONS C7); caregiver-side missed = they watched it happen. */
async function writeMissedCallAlert(raw: RawCall): Promise<void> {
  if (raw.caller !== "senior") return;
  try {
    const persona = await getDemoPersona();
    if (!persona) return;
    await prisma.alert.create({
      data: {
        seniorId: persona.senior.id,
        caregiverId: persona.caregiver.id,
        type: "missed_call",
        severity: "info",
        title: `${persona.senior.name} tried to call you`,
        body: `${persona.senior.name} rang you on KakiCare just now but couldn't reach you. He might just want a chat — call back when you're free.`,
        read: false,
      },
    });
  } catch (err) {
    console.error("[call] missed-call alert write failed", err);
  }
}

async function derive(now: number): Promise<void> {
  const s = state();
  const before = s.raw;
  const derived = deriveCall(s.raw, now);
  s.raw = derived.raw;
  if (derived.justMissed && !s.missedAlertWritten && before) {
    s.missedAlertWritten = true;
    await writeMissedCallAlert(before);
  }
  if (derived.phase === "idle" && before !== null) {
    s.sigs = {};
    s.missedAlertWritten = false;
  }
}

async function mintRtc(role: CallRole, callId: string): Promise<CallStateDTO["rtc"]> {
  const s = state();
  const cached = s.sigs[role];
  if (cached && cached.roomId === callId) return cached;
  const token = await getRtcTokenProvider().mintUserSig(role, role);
  const rtc: CallStateDTO["rtc"] = {
    provider: adapterEnv().RTC_PROVIDER === "trtc" ? "trtc" : "mock",
    sdkAppId: token.sdkAppId,
    userSig: token.userSig,
    roomId: callId,
  };
  s.sigs[role] = rtc;
  return rtc;
}

async function toDTO(forRole: CallRole, now: number): Promise<CallStateDTO> {
  const s = state();
  const derived = deriveCall(s.raw, now);
  const raw = derived.raw;
  const phase = derived.phase;
  const rtc = phase === "active" && raw ? await mintRtc(forRole, raw.callId) : null;
  const durationSec =
    raw?.answeredAt != null
      ? Math.max(
          0,
          Math.floor(((raw.endedAt ?? now) - raw.answeredAt) / 1000),
        )
      : null;
  return {
    phase,
    callId: raw?.callId ?? null,
    caller: raw?.caller ?? null,
    youAre: raw ? (raw.caller === forRole ? "caller" : "callee") : null,
    answeredAt: raw?.answeredAt ? new Date(raw.answeredAt).toISOString() : null,
    endReason: raw?.endReason ?? null,
    durationSec,
    rtc,
  };
}

export async function callStart(role: CallRole): Promise<CallActionResponse> {
  const now = Date.now();
  await derive(now);
  const s = state();
  const result = startCall(s.raw, role, now, randomUUID());
  if (result.ok) s.raw = result.raw;
  return {
    ok: result.ok,
    reason: result.ok ? undefined : result.reason,
    state: await toDTO(role, now),
  };
}

export async function callAnswer(role: CallRole): Promise<CallActionResponse> {
  const now = Date.now();
  await derive(now);
  const s = state();
  const result = answerCall(s.raw, role, now);
  if (result.ok) s.raw = result.raw;
  return {
    ok: result.ok,
    reason: result.ok ? undefined : result.reason,
    state: await toDTO(role, now),
  };
}

export async function callEnd(
  role: CallRole,
  declined: boolean,
): Promise<CallActionResponse> {
  const now = Date.now();
  await derive(now);
  const s = state();
  s.raw = endCall(s.raw, role, now, declined).raw;
  return { ok: true, state: await toDTO(role, now) };
}

export async function callState(role: CallRole): Promise<CallStateDTO> {
  const now = Date.now();
  await derive(now);
  const s = state();
  s.raw = heartbeat(s.raw, role, now);
  return toDTO(role, now);
}
