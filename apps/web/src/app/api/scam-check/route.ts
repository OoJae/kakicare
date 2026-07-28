import { getAgentPlatform } from "@kakicare/agents";
import {
  ScamCheckRequestSchema,
  type AgentResult,
  type ScamCheckResponse,
  type SourceChannel,
} from "@kakicare/shared";
import { NextResponse } from "next/server";
import { getDemoPersona } from "@/server/demo-persona";
import { executeScamActions } from "@/server/scam-actions";

export const dynamic = "force-dynamic";

/**
 * THE hero endpoint (Flow A). Contract (DECISIONS Phase 1 #9): never 500 to
 * the senior — always 200 with a verdict; `persisted:false` + null checkId
 * when the DB is down, so the UI never claims actions that didn't happen.
 * 400 only on an invalid body (which the UI prevents).
 */

/** Degraded fallback when even the orchestrator throws (mirrors ScamShield's FALLBACK). */
const DEGRADED: AgentResult = {
  replyText: "I couldn't check this one properly just now. Safest to check with your family first.",
  replyLang: "zh",
  verdict: {
    risk: "MEDIUM",
    category: "unknown",
    matchedPatternIds: [],
    reasons: [
      "I couldn't check this one properly just now.",
      "Safest to check with your family first before replying or clicking anything.",
    ],
    recommendedActions: ["tell_family"],
  },
  actions: [],
};

// 3s idempotency window (P0-3): the map stores the IN-FLIGHT PROMISE, set
// before any await — overlapping same-text requests share one execution, so
// a ghost double-tap can never create two caregiver alerts. Double-taps are
// primarily prevented by the UI unmounting the form; this is the backstop.
// The soak script sleeps 4s between runs — keep DEDUPE_TTL_MS strictly
// below that (scripts/soak-flow-a.ts).
const DEDUPE_TTL_MS = 3_000;
const recent = new Map<string, { at: number; promise: Promise<ScamCheckResponse> }>();

export async function POST(req: Request) {
  const body = await req.json().catch(() => null);
  const parsed = ScamCheckRequestSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ ok: false, error: "invalid body" }, { status: 400 });
  }
  const { text, channel } = parsed.data;

  const now = Date.now();
  for (const [key, entry] of recent) {
    if (now - entry.at > DEDUPE_TTL_MS) recent.delete(key);
  }
  const inFlight = recent.get(text);
  if (inFlight) return NextResponse.json(await inFlight.promise);

  const promise = handleScamCheck(text, channel);
  recent.set(text, { at: now, promise });
  return NextResponse.json(await promise);
}

async function handleScamCheck(
  text: string,
  channel: SourceChannel,
): Promise<ScamCheckResponse> {
  const persona = await getDemoPersona();

  let result: AgentResult;
  try {
    result = await getAgentPlatform().runOrchestrator({
      type: "scam_check_text",
      seniorId: persona?.senior.id ?? "demo-senior",
      text,
      channel,
    });
  } catch (err) {
    console.error("[scam-check] orchestrator failed, degraded verdict", err);
    result = DEGRADED;
  }

  let checkId: string | null = null;
  let executed: ScamCheckResponse["actions"] = [];
  if (persona && result.verdict) {
    ({ checkId, executed } = await executeScamActions({
      seniorId: persona.senior.id,
      caregiverId: persona.caregiver.id,
      seniorName: persona.senior.name,
      rawText: text,
      channel,
      result,
    }));
  }

  return {
    ok: true,
    verdict: result.verdict ?? DEGRADED.verdict!,
    replyText: result.replyText,
    replyLang: result.replyLang,
    phraseId: result.phraseId,
    checkId,
    persisted: checkId !== null,
    caregiverName: persona?.caregiver.name ?? "your family",
    actions: executed,
  };
}
