import { adapterEnv } from "../env";
import { CachingTtsClient } from "./caching";
import { MockTtsClient } from "./mock";
import { TencentTtsClient } from "./tencent";
import type { TtsClient } from "./types";

export * from "./types";
export * from "./phrase-bank";
export { CachingTtsClient } from "./caching";
export { LruCache } from "./cache";

let instance: TtsClient | undefined;

export function getTtsClient(): TtsClient {
  if (!instance) {
    // caching wraps ONLY the real client — the mock's static URL needs no
    // cache and caching it would swallow its narration logs
    instance =
      adapterEnv().TTS_PROVIDER === "tencent"
        ? new CachingTtsClient(new TencentTtsClient())
        : new MockTtsClient();
  }
  return instance;
}
