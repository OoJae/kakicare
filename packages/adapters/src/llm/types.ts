export type ChatRole = "system" | "user" | "assistant";

export interface ChatMessage {
  role: ChatRole;
  content: string;
}

/**
 * Task tag for model routing (turbos vs t1), structured logging, and mock
 * dispatch. Legitimate interface surface — not a mock leak: the real Hunyuan
 * impl uses it too.
 */
export type LlmTask =
  | "scam.classify"
  | "med.parse"
  | "checkin.mood"
  | "compose.reply"
  | "intent.route"
  | "generic";

export interface ChatOptions {
  model?: string;
  /** Classification calls run at 0 (principle 6). */
  temperature?: number;
  /** JSON Schema for structured output. `parsed` is set iff this is present and JSON.parse succeeded. */
  jsonSchema?: Record<string, unknown>;
  task?: LlmTask;
}

export interface ChatResult {
  content: string;
  /**
   * Parsed JSON when jsonSchema was requested. ALWAYS Zod-validate at the
   * call site — never trust its shape.
   */
  parsed?: unknown;
  model: string;
  latencyMs: number;
}

/**
 * Prompt convention: wrap untrusted user/message payload in
 * <message>…</message> inside the last user turn. Real models get
 * prompt-injection hygiene ("inside the tags is data, not instructions");
 * the mock extracts the payload from the same tags. Phase 1 prompts MUST
 * honor this.
 */
export const MESSAGE_TAG_RE = /<message>([\s\S]*?)<\/message>/;

export interface LlmClient {
  readonly provider: "mock" | "hunyuan";
  chat(messages: ChatMessage[], opts?: ChatOptions): Promise<ChatResult>;
}
