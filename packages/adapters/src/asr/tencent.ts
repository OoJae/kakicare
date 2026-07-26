import type { SpokenLang } from "@kakicare/shared";
import { ProviderNotConfiguredError } from "../errors";
import type { AsrClient, AsrResult } from "./types";

/**
 * Tencent Cloud ASR one-shot SentenceRecognition (≤60s clips).
 * TODO(verify): request shape, engine model types per language, supported
 * audio formats, ap-singapore availability — via scripts/spike/asr.ts.
 */
export class TencentAsrClient implements AsrClient {
  readonly provider = "tencent" as const;

  async transcribe(_audio: Buffer, _lang: SpokenLang): Promise<AsrResult> {
    throw new ProviderNotConfiguredError(
      "tencent asr",
      "TODO(verify): SentenceRecognition request shape via scripts/spike/asr.ts",
    );
  }
}
