import { adapterEnv } from "../env";
import { HunyuanLlmClient } from "./hunyuan";
import { MockLlmClient } from "./mock";
import type { LlmClient } from "./types";

export * from "./types";
export { HUNYUAN_CHAT_URL, HUNYUAN_DEFAULT_MODEL } from "./hunyuan";
export { classify } from "./mock-rules";
export { routeIntent } from "./intent-rules";
export { tagMood } from "./mood-rules";

let instance: LlmClient | undefined;

export function getLlmClient(): LlmClient {
  if (!instance) {
    instance =
      adapterEnv().LLM_PROVIDER === "hunyuan"
        ? new HunyuanLlmClient()
        : new MockLlmClient();
  }
  return instance;
}
