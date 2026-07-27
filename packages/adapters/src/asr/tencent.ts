import type { SpokenLang } from "@kakicare/shared";
import { z } from "zod";
import { requireTencentCreds, tcCall, type TencentCreds } from "../tencent/tc3";
import type { AsrClient, AsrResult, AudioFormat } from "./types";

/**
 * Tencent Cloud ASR one-shot SentenceRecognition (≤60s clips, guide §2).
 * All request-shape constants are TODO(verify) via scripts/spike/asr.ts once
 * keys exist. NAMED RISK: documented VoiceFormat list may not accept the
 * webm container Chrome records — spike a real webm/opus blob; prefer
 * audio/mp4 capture where supported (RecordButton already does).
 */

const ENG_SERVICE_TYPE: Record<SpokenLang, string> = {
  zh: "16k_zh", // TODO(verify): vs 16k_zh_dialect / current engine catalog
  en: "16k_en", // TODO(verify)
};

const VOICE_FORMAT: Record<AudioFormat, string> = {
  webm: "ogg-opus", // TODO(verify): webm container acceptance
  mp4: "m4a", // TODO(verify)
  wav: "wav",
  mp3: "mp3",
};

/** TODO(verify): documented base64 payload cap; clamp lower after the spike. */
const MAX_AUDIO_BYTES = 2 * 1024 * 1024;

const ResponseSchema = z.object({
  Response: z.object({ Result: z.string().optional() }),
});

export class TencentAsrClient implements AsrClient {
  readonly provider = "tencent" as const;
  private readonly creds: TencentCreds;

  constructor() {
    this.creds = requireTencentCreds("tencent asr");
  }

  async transcribe(
    audio: Buffer,
    lang: SpokenLang,
    opts?: { format?: AudioFormat },
  ): Promise<AsrResult> {
    if (audio.length > MAX_AUDIO_BYTES) {
      throw new Error(`audio too large for SentenceRecognition (${audio.length} bytes)`);
    }
    const json = ResponseSchema.parse(
      await tcCall({
        service: "asr",
        action: "SentenceRecognition",
        version: "2019-06-14",
        region: this.creds.TENCENT_REGION,
        secretId: this.creds.TENCENT_SECRET_ID,
        secretKey: this.creds.TENCENT_SECRET_KEY,
        payload: {
          EngSerViceType: ENG_SERVICE_TYPE[lang],
          SourceType: 1,
          VoiceFormat: VOICE_FORMAT[opts?.format ?? "webm"],
          Data: audio.toString("base64"),
          DataLen: audio.length,
        },
      }),
    );
    return {
      transcript: json.Response.Result ?? "",
      // TODO(verify): SentenceRecognition has no reliable overall confidence field
      confidence: 0.9,
      lang,
    };
  }
}
