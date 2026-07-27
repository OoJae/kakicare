import { randomUUID } from "node:crypto";
import type { SpokenLang } from "@kakicare/shared";
import { z } from "zod";
import { requireTencentCreds, tcCall, type TencentCreds } from "../tencent/tc3";
import type { TtsClient, TtsResult } from "./types";

/**
 * Tencent Cloud TTS TextToVoice (guide §2). Voice ids and limits are
 * TODO(verify) via scripts/spike/tts.ts once keys exist.
 */

const VOICE_TYPE: Record<SpokenLang, number> = {
  zh: 101001, // TODO(verify): warm zh female voice id from current catalog
  en: 101050, // TODO(verify): en voice id
};

/** TODO(verify): basic-voice character limit (~150); clamp on a sentence boundary. */
const MAX_TEXT_CHARS = 140;

function clampText(text: string): string {
  if (text.length <= MAX_TEXT_CHARS) return text;
  const slice = text.slice(0, MAX_TEXT_CHARS);
  const lastBreak = Math.max(
    slice.lastIndexOf("。"),
    slice.lastIndexOf("."),
    slice.lastIndexOf("！"),
    slice.lastIndexOf("!"),
  );
  return lastBreak > 40 ? slice.slice(0, lastBreak + 1) : slice;
}

const ResponseSchema = z.object({
  Response: z.object({ Audio: z.string() }),
});

export class TencentTtsClient implements TtsClient {
  readonly provider = "tencent" as const;
  private readonly creds: TencentCreds;

  constructor() {
    this.creds = requireTencentCreds("tencent tts");
  }

  async synthesize(
    text: string,
    lang: SpokenLang,
    voice?: string,
  ): Promise<TtsResult> {
    const json = ResponseSchema.parse(
      await tcCall({
        service: "tts",
        action: "TextToVoice",
        version: "2019-08-23",
        region: this.creds.TENCENT_REGION,
        secretId: this.creds.TENCENT_SECRET_ID,
        secretKey: this.creds.TENCENT_SECRET_KEY,
        payload: {
          Text: clampText(text),
          SessionId: randomUUID(),
          VoiceType: voice ? Number(voice) : VOICE_TYPE[lang],
          Codec: "mp3",
          // TODO(verify): PrimaryLanguage param necessity per voice
          // TODO(tune): Speed slightly slower for seniors
        },
      }),
    );
    return {
      audioBuffer: Buffer.from(json.Response.Audio, "base64"),
      mime: "audio/mpeg",
      cached: false,
    };
  }
}
