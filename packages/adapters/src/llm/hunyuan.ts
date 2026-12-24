import { z } from "zod";
import { ProviderNotConfiguredError } from "../errors";
import { TencentApiError } from "../tencent/tc3";
import type { ChatMessage, ChatOptions, ChatResult, LlmClient } from "./types";

/**
 * Tencent Hunyuan via TokenHub's OpenAI-compatible endpoint (the old
 * api.hunyuan.cloud.tencent.com platform is retired). Docs:
 * https://www.tencentcloud.com/document/product/1300/80695
 *
 * Keys are site-bound: this is the international (Singapore) host, so a key
 * issued on the mainland (Guangzhou) site is rejected with 401.
 *
 * TODO(verify) on the first live run: hy4 has deep thinking ON by default,
 * which costs latency. If the eval is too slow, the documented switch is
 * `reasoning_effort: "no_think"`.
 */
export const HUNYUAN_CHAT_URL =
  "https://tokenhub-intl.tencentcloudmaas.com/v1/chat/completions";
export const HUNYUAN_DEFAULT_MODEL = "hy4";

/** Below the eval's 30s per-case limit, so a hang surfaces as our error. */
const DEFAULT_TIMEOUT_MS = 25_000;

const CompletionSchema = z.object({
  model: z.string().optional(),
  choices: z
    .array(z.object({ message: z.object({ content: z.string().nullish() }) }))
    .min(1),
});

const ErrorBodySchema = z.object({
  error: z.object({
    message: z.string(),
    code: z.union([z.string(), z.number()]).optional(),
    request_id: z.string().optional(),
  }),
});

/** Puts the schema in the system prompt, extending the caller's if there is one. */
function withJsonInstruction(
  messages: ChatMessage[],
  jsonSchema: Record<string, unknown>,
): ChatMessage[] {
  const instruction =
    "Reply with one JSON value only: no markdown, no code fences, no commentary. " +
    `It must match this JSON Schema:\n${JSON.stringify(jsonSchema)}`;
  const [first, ...rest] = messages;
  return first?.role === "system"
    ? [{ role: "system", content: `${first.content}\n\n${instruction}` }, ...rest]
    : [{ role: "system", content: instruction }, ...messages];
}

/** Undefined when the reply is not JSON; call sites then retry and fall back. */
function parseJsonReply(content: string): unknown {
  const fenced = /^```(?:json)?\s*([\s\S]*?)\s*```$/i.exec(content.trim());
  try {
    return JSON.parse(fenced?.[1] ?? content);
  } catch {
    return undefined;
  }
}

function parseJsonBody(body: string): unknown {
  try {
    return JSON.parse(body);
  } catch {
    return undefined;
  }
}

function httpError(status: number, body: string): TencentApiError {
  const parsed = ErrorBodySchema.safeParse(parseJsonBody(body));
  if (!parsed.success) {
    return new TencentApiError(`HTTP ${status}`, body.slice(0, 200) || "no response body");
  }
  const { code, message, request_id } = parsed.data.error;
  return new TencentApiError(
    `HTTP ${status}${code === undefined ? "" : ` (${code})`}`,
    message,
    request_id,
  );
}

export class HunyuanLlmClient implements LlmClient {
  readonly provider = "hunyuan" as const;

  constructor(private readonly timeoutMs: number = DEFAULT_TIMEOUT_MS) {}

  async chat(messages: ChatMessage[], opts?: ChatOptions): Promise<ChatResult> {
    // Checked per call, not in the constructor: agents resolve the client
    // outside their try blocks, and a missing key must reach their fallbacks.
    const apiKey = process.env.TENCENT_HUNYUAN_API_KEY;
    if (!apiKey) {
      throw new ProviderNotConfiguredError(
        "hunyuan llm",
        "TENCENT_HUNYUAN_API_KEY missing from env",
      );
    }

    const model = opts?.model ?? HUNYUAN_DEFAULT_MODEL;
    const started = Date.now();
    const { status, ok, body } = await this.post(apiKey, {
      model,
      messages: opts?.jsonSchema ? withJsonInstruction(messages, opts.jsonSchema) : messages,
      temperature: opts?.temperature,
    });
    const latencyMs = Date.now() - started;

    if (!ok) throw httpError(status, body);

    const completion = CompletionSchema.safeParse(parseJsonBody(body));
    if (!completion.success) {
      throw new Error(`hunyuan llm: unexpected response shape: ${body.slice(0, 200)}`);
    }
    const content = completion.data.choices[0]?.message.content;
    if (!content?.trim()) throw new Error("hunyuan llm: empty reply");

    return {
      content,
      parsed: opts?.jsonSchema ? parseJsonReply(content) : undefined,
      model: completion.data.model ?? model,
      latencyMs,
    };
  }

  /** The timeout covers reading the body too, not just the response headers. */
  private async post(
    apiKey: string,
    payload: Record<string, unknown>,
  ): Promise<{ status: number; ok: boolean; body: string }> {
    try {
      const res = await fetch(HUNYUAN_CHAT_URL, {
        method: "POST",
        headers: {
          Authorization: `Bearer ${apiKey}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify(payload),
        signal: AbortSignal.timeout(this.timeoutMs),
      });
      return { status: res.status, ok: res.ok, body: await res.text() };
    } catch (err) {
      if (err instanceof Error && err.name === "TimeoutError") {
        throw new Error(`hunyuan llm: timed out after ${this.timeoutMs}ms`, { cause: err });
      }
      throw err;
    }
  }
}
