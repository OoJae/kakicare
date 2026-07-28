import { getAgentPlatform } from "@kakicare/agents";
import {
  OrchestrateRequestSchema,
  type AgentResult,
  type MoodTag,
  type OrchestrateResponse,
} from "@kakicare/shared";
import { NextResponse } from "next/server";
import { getDemoPersona } from "@/server/demo-persona";
import { persistCheckin } from "@/server/checkin-actions";
import { buildOrchestratorContext } from "@/server/orchestrator-context";
import { executeScamActions } from "@/server/scam-actions";

export const dynamic = "force-dynamic";

/**
 * The single free-form entry point (guide §1.2): home-mic utterance →
 * intent-routed specialist → executed actions. Text-in (client does /api/asr
 * first — DECISIONS O2). Never-500 to the senior.
 */
export async function POST(req: Request) {
  const body = await req.json().catch(() => null);
  const parsed = OrchestrateRequestSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ ok: false, error: "invalid body" }, { status: 400 });
  }
  const { transcript, lang } = parsed.data;

  const persona = await getDemoPersona();
  const ctx = persona ? await buildOrchestratorContext(persona) : undefined;

  let result: AgentResult;
  try {
    result = await getAgentPlatform().runOrchestrator(
      {
        type: "voice_utterance",
        seniorId: persona?.senior.id ?? "demo-senior",
        transcript,
        lang,
      },
      ctx,
    );
  } catch (err) {
    console.error("[orchestrate] failed, humble fallback", err);
    result = {
      replyText: "Aiyah, Kaki not so sure what you mean. Try again ah?",
      replyLang: "zh",
      intent: "unknown",
      actions: [],
    };
  }

  let checkId: string | null = null;
  let persisted = false;
  let executed: OrchestrateResponse["actions"] = [];

  if (persona) {
    if (result.verdict) {
      ({ checkId, executed } = await executeScamActions({
        seniorId: persona.senior.id,
        caregiverId: persona.caregiver.id,
        seniorName: persona.senior.name,
        rawText: transcript,
        channel: "voice",
        result,
      }));
      persisted = checkId !== null;
    }
    const logCheckin = result.actions.find((a) => a.type === "log_checkin");
    if (logCheckin) {
      const saved = await persistCheckin({
        seniorId: persona.senior.id,
        caregiverId: persona.caregiver.id,
        seniorName: persona.senior.name,
        transcript,
        moodTag: (logCheckin.payload.moodTag as MoodTag) ?? "ok",
      });
      persisted = saved.persisted;
      executed = [
        ...executed,
        { type: "log_checkin", status: saved.persisted ? "done" : "failed" },
      ];
    }
    const suggestCall = result.actions.find((a) => a.type === "suggest_call");
    if (suggestCall) {
      executed = [
        ...executed,
        { type: "suggest_call", status: "done", detail: persona.caregiver.name },
      ];
    }
  }

  const res: OrchestrateResponse = {
    ok: true,
    intent: result.intent ?? "unknown",
    replyText: result.replyText,
    replyLang: result.replyLang,
    phraseId: result.phraseId,
    verdict: result.verdict,
    checkId,
    persisted,
    caregiverName: persona?.caregiver.name ?? "Mei Ling",
    actions: executed,
  };
  return NextResponse.json(res);
}
