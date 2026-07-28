import { routeIntent } from "./intent-rules";
import { classify } from "./mock-rules";
import { tagMood } from "./mood-rules";
import {
  MESSAGE_TAG_RE,
  type ChatMessage,
  type ChatOptions,
  type ChatResult,
  type LlmClient,
} from "./types";

const MOCK_MODEL = "mock-rules-v1";
const MOCK_LATENCY_MS = 42;

function lastUserContent(messages: ChatMessage[]): string {
  for (let i = messages.length - 1; i >= 0; i--) {
    const msg = messages[i];
    if (msg && msg.role === "user") return msg.content;
  }
  return "";
}

/** Payload = <message>…</message> content if present, else the whole last user turn. */
function extractPayload(messages: ChatMessage[]): string {
  const content = lastUserContent(messages);
  const tagged = MESSAGE_TAG_RE.exec(content);
  return (tagged?.[1] ?? content).trim();
}

function result(content: string, parsed?: unknown): ChatResult {
  return { content, parsed, model: MOCK_MODEL, latencyMs: MOCK_LATENCY_MS };
}

/**
 * Deterministic mock LlmClient. Dispatches on opts.task; canned outputs are
 * shape-identical to real Hunyuan responses so every downstream Zod parse,
 * DB write, and UI banner is exercised for real.
 */
export class MockLlmClient implements LlmClient {
  readonly provider = "mock" as const;

  async chat(messages: ChatMessage[], opts?: ChatOptions): Promise<ChatResult> {
    switch (opts?.task) {
      case "scam.classify": {
        const verdict = classify(extractPayload(messages));
        return result(JSON.stringify(verdict, null, 2), verdict);
      }
      case "med.parse": {
        const parsed = {
          drug: "Amlodipine",
          dose: "5mg",
          times: ["08:00"],
          frequency: "daily",
          critical: true,
        };
        return result(JSON.stringify(parsed, null, 2), parsed);
      }
      case "checkin.mood": {
        const parsed = tagMood(extractPayload(messages));
        return result(JSON.stringify(parsed, null, 2), parsed);
      }
      case "intent.route": {
        const parsed = routeIntent(extractPayload(messages));
        return result(JSON.stringify(parsed, null, 2), parsed);
      }
      case "compose.reply":
      case "generic":
      default: {
        const content = "Okay! I help you check, don't worry ah.";
        return result(content, opts?.jsonSchema ? { note: content } : undefined);
      }
    }
  }
}
