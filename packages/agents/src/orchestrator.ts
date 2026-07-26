import type { AgentPlatform } from "@kakicare/adapters";
import {
  t,
  type AgentAction,
  type AgentEvent,
  type AgentResult,
  type Verdict,
} from "@kakicare/shared";
import { classifyMessage } from "./scamshield";

/**
 * Track-1 orchestrator (guide §8): local TS implementation of AgentPlatform.
 * Phase 0 handles scam_check_text end-to-end (Flow A server-side); other
 * event types get a friendly not-yet reply. Intent classification for voice
 * arrives in Phase 3.
 */
export class CodeAgentPlatform implements AgentPlatform {
  readonly platform = "code" as const;

  async runOrchestrator(input: AgentEvent): Promise<AgentResult> {
    switch (input.type) {
      case "scam_check_text": {
        const verdict = await classifyMessage(input.text);
        return {
          replyText: verdictReply(verdict),
          replyLang: "zh",
          phraseId: verdict.risk === "HIGH" ? "warn_gov_imp" : undefined,
          verdict,
          actions: verdictActions(input, verdict),
        };
      }
      case "voice_utterance":
      case "photo":
      case "timer_tick":
        return {
          replyText: "Okay! This one coming soon ah — Kaki still learning.",
          replyLang: "en",
          actions: [],
        };
    }
  }
}

function verdictReply(verdict: Verdict): string {
  const banner = t("zh", `verdict.${verdict.risk}`);
  return `${banner} ${verdict.reasons.join(" ")}`;
}

function verdictActions(
  input: Extract<AgentEvent, { type: "scam_check_text" }>,
  verdict: Verdict,
): AgentAction[] {
  const base: AgentAction = {
    type: "log_scam_check",
    payload: { seniorId: input.seniorId, channel: input.channel, verdict },
  };
  if (verdict.risk !== "HIGH") return [base];
  return [
    base,
    {
      type: "blocklist_add",
      payload: { seniorId: input.seniorId, reason: verdict.category },
    },
    {
      type: "alert_caregiver",
      payload: { seniorId: input.seniorId, severity: "urgent", verdict },
    },
  ];
}
