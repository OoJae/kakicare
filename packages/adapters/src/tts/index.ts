import { adapterEnv } from "../env";
import { MockTtsClient } from "./mock";
import { TencentTtsClient } from "./tencent";
import type { TtsClient } from "./types";

export * from "./types";
export * from "./phrase-bank";

let instance: TtsClient | undefined;

export function getTtsClient(): TtsClient {
  if (!instance) {
    instance =
      adapterEnv().TTS_PROVIDER === "tencent"
        ? new TencentTtsClient()
        : new MockTtsClient();
  }
  return instance;
}
