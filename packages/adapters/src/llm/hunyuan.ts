import { ProviderNotConfiguredError } from "../errors";
import type { ChatMessage, ChatOptions, ChatResult, LlmClient } from "./types";

/**
 * Tencent Hunyuan via its OpenAI-compatible endpoint.
 * TODO(verify): exact host (api.hunyuan.cloud.tencent.com?), current model
 * names (hunyuan-turbos / hunyuan-t1), JSON-mode support — check console on
 * Day 1 with scripts/spike/hunyuan-chat.ts, then implement.
 */
export class HunyuanLlmClient implements LlmClient {
  readonly provider = "hunyuan" as const;

  async chat(_messages: ChatMessage[], _opts?: ChatOptions): Promise<ChatResult> {
    throw new ProviderNotConfiguredError(
      "hunyuan llm",
      "TODO(verify): confirm endpoint + model names via scripts/spike/hunyuan-chat.ts",
    );
  }
}
