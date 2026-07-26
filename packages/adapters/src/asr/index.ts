import { adapterEnv } from "../env";
import { MockAsrClient } from "./mock";
import { TencentAsrClient } from "./tencent";
import type { AsrClient } from "./types";

export * from "./types";
export { MOCK_TRANSCRIPTS } from "./mock";

let instance: AsrClient | undefined;

export function getAsrClient(): AsrClient {
  if (!instance) {
    instance =
      adapterEnv().ASR_PROVIDER === "tencent"
        ? new TencentAsrClient()
        : new MockAsrClient();
  }
  return instance;
}
