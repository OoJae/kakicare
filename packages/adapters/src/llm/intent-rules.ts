import type { IntentResult } from "@kakicare/shared";

/**
 * Deterministic keyword-rule intent router backing the mock LlmClient (house
 * style: ordered, first-match-wins). SCAM FIRST — safety-first ordering: the
 * hero transcript contains "call our officer and transfer my savings", so
 * "call" must never win over the scam signals. Order proven by test.
 */

interface IntentRule {
  intent: IntentResult["intent"];
  match: RegExp;
  confidence: number;
}

const RULES: readonly IntentRule[] = [
  {
    intent: "scam_check",
    match:
      /check (this|the)?\s*message|help me check|scam|骗|诈骗|money laundering|safety account|\bOTP\b|\bNRIC\b|arrest|警察|transfer (my|your)? ?(savings|money)|prize|\bwon\b|customs fee|suspended/i,
    confidence: 0.95,
  },
  {
    intent: "med_query",
    match: /medicine|medication|\bpill\b|\bdose\b|吃药|我的药|几点吃/i,
    confidence: 0.9,
  },
  {
    intent: "family_call",
    match: /\bcall\b|\bphone\b|打电话|打给|视频/i,
    confidence: 0.9,
  },
  {
    intent: "checkin_reply",
    match:
      /good morning|morning|today i|i feel|feeling|slept|tired|pain|boring|早上好|今天|开心|很好|累|无聊/i,
    confidence: 0.85,
  },
];

export function routeIntent(text: string): IntentResult {
  for (const rule of RULES) {
    if (rule.match.test(text)) {
      return { intent: rule.intent, confidence: rule.confidence };
    }
  }
  return { intent: "unknown", confidence: 0.4 }; // humble default (guide §12)
}
