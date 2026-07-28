import type { AgentPlatform } from "@kakicare/adapters";
import {
  t,
  type AgentAction,
  type AgentEvent,
  type AgentResult,
  type OrchestratorContext,
  type Verdict,
} from "@kakicare/shared";
import { tagCheckinMood } from "./checkin";
import { classifyIntent } from "./intent";
import { classifyMessage } from "./scamshield";

/**
 * Track-1 orchestrator (guide §1.2, §8): local TS implementation of
 * AgentPlatform. Phase 3: free-form voice utterances are intent-classified
 * and routed to specialists. Context (ctx) is server-derived trusted data the
 * API layer injects — this package stays persistence-free.
 */
export class CodeAgentPlatform implements AgentPlatform {
  readonly platform = "code" as const;

  async runOrchestrator(
    input: AgentEvent,
    ctx?: OrchestratorContext,
  ): Promise<AgentResult> {
    const lang = ctx?.seniorLang ?? "zh";
    switch (input.type) {
      case "scam_check_text": {
        const verdict = await classifyMessage(input.text);
        return {
          ...scamResult(verdict, lang),
          actions: scamActions(input.seniorId, input.channel, verdict),
        };
      }
      case "voice_utterance": {
        const { intent } = await classifyIntent(input.transcript);
        switch (intent) {
          case "scam_check": {
            const verdict = await classifyMessage(input.transcript);
            return {
              ...scamResult(verdict, lang),
              intent,
              actions: scamActions(input.seniorId, "voice", verdict),
            };
          }
          case "med_query": {
            const replyText = ctx?.nextDose
              ? t(lang, "senior.orchestrate.medQuery.next")
                  .replace("{med}", ctx.nextDose.medName)
                  .replace("{dose}", ctx.nextDose.dose)
                  .replace("{time}", ctx.nextDose.timeLabel)
              : t(lang, "senior.med.empty");
            return { replyText, replyLang: lang, intent, actions: [] };
          }
          case "family_call": {
            const caregiverName = ctx?.caregiverName ?? "your family";
            return {
              replyText: t(lang, "senior.orchestrate.familyCall").replace(
                "{name}",
                caregiverName,
              ),
              replyLang: lang,
              phraseId: "call_family_first",
              intent,
              actions: [{ type: "suggest_call", payload: { caregiverName } }],
            };
          }
          case "checkin_reply": {
            const mood = await tagCheckinMood(input.transcript);
            return {
              replyText: t(lang, `senior.checkin.reply.${mood.moodTag}`),
              replyLang: lang,
              phraseId: "good_job",
              intent,
              actions: [
                {
                  type: "log_checkin",
                  payload: {
                    transcript: input.transcript,
                    lang: input.lang,
                    moodTag: mood.moodTag,
                    note: mood.note,
                  },
                },
              ],
            };
          }
          default:
            return {
              replyText: t(lang, "senior.orchestrate.unknown"),
              replyLang: lang,
              intent: "unknown",
              actions: [],
            };
        }
      }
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

function scamResult(verdict: Verdict, lang: OrchestratorContext["seniorLang"]) {
  const banner = t(lang, `verdict.${verdict.risk}`);
  return {
    replyText: `${banner} ${verdict.reasons.join(" ")}`,
    replyLang: lang,
    phraseId: verdict.risk === "HIGH" ? "warn_gov_imp" : undefined,
    verdict,
  };
}

function scamActions(
  seniorId: string,
  channel: string,
  verdict: Verdict,
): AgentAction[] {
  const base: AgentAction = {
    type: "log_scam_check",
    payload: { seniorId, channel, verdict },
  };
  if (verdict.risk !== "HIGH") return [base];
  return [
    base,
    { type: "blocklist_add", payload: { seniorId, reason: verdict.category } },
    { type: "alert_caregiver", payload: { seniorId, severity: "urgent", verdict } },
  ];
}
