import type { SpokenLang } from "@kakicare/shared";
import type { TtsClient, TtsResult } from "./types";

/**
 * Returns a committed 1-second placeholder clip (apps/web/public/mock/) and
 * logs what would have been spoken, so devs can follow the voice track.
 */
export class MockTtsClient implements TtsClient {
  readonly provider = "mock" as const;

  async synthesize(text: string, lang: SpokenLang): Promise<TtsResult> {
    console.log(`[tts:mock] would speak (${lang}): ${text}`);
    return {
      audioUrl: "/mock/tts-placeholder.wav",
      mime: "audio/wav",
      cached: false,
    };
  }
}
