import { adapterEnv } from "../env";
import { MockOcrClient } from "./mock";
import { TencentOcrClient } from "./tencent";
import type { OcrClient } from "./types";

export * from "./types";
export { MOCK_OCR_SETS } from "./mock";

let instance: OcrClient | undefined;

export function getOcrClient(): OcrClient {
  if (!instance) {
    instance =
      adapterEnv().OCR_PROVIDER === "tencent"
        ? new TencentOcrClient()
        : new MockOcrClient();
  }
  return instance;
}
