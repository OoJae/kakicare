import type { SpokenLang } from "@kakicare/shared";
import { ProviderNotConfiguredError } from "../errors";
import type { TtsClient, TtsResult } from "./types";

/**
 * Tencent Cloud TTS TextToVoice (zh + en), with audio caching for repeated
 * phrases (Phase 2).
 * TODO(verify): voice type ids per language, any Minnan/Hokkien voice,
 * ap-singapore availability — via scripts/spike/tts.ts.
 */
export class TencentTtsClient implements TtsClient {
  readonly provider = "tencent" as const;

  async synthesize(_text: string, _lang: SpokenLang): Promise<TtsResult> {
    throw new ProviderNotConfiguredError(
      "tencent tts",
      "TODO(verify): TextToVoice voice ids via scripts/spike/tts.ts",
    );
  }
}
