import type { SpokenLang } from "@kakicare/shared";

export type AudioFormat = "webm" | "mp4" | "wav" | "mp3";

export interface AsrResult {
  transcript: string;
  confidence: number;
  lang: SpokenLang;
}

export interface AsrClient {
  readonly provider: "mock" | "tencent";
  transcribe(
    audio: Buffer,
    lang: SpokenLang,
    opts?: { format?: AudioFormat },
  ): Promise<AsrResult>;
}
