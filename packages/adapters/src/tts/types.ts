import type { SpokenLang } from "@kakicare/shared";

export interface TtsResult {
  /** Exactly one of audioUrl / audioBuffer is set. */
  audioUrl?: string;
  audioBuffer?: Buffer;
  mime: "audio/mpeg" | "audio/wav";
  cached: boolean;
}

export interface TtsClient {
  readonly provider: "mock" | "tencent";
  synthesize(
    text: string,
    lang: SpokenLang,
    voice?: string,
  ): Promise<TtsResult>;
}
