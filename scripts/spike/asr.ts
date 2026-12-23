/**
 * Day-1 spike: Tencent ASR SentenceRecognition. Pass a real speech clip for a
 * proper test; with no arg it sends the committed silent wav (an empty
 * transcript still proves auth/region/shape work).
 *   pnpm tsx scripts/spike/asr.ts [path/to/speech.wav] [zh|en]
 *
 * TODO(verify): EngSerViceType values per language, format params,
 * ap-singapore availability.
 */
import { readFileSync } from "node:fs";
import { extname } from "node:path";
import { requireEnv, tcCall } from "./_tc-common";

const env = requireEnv("TENCENT_SECRET_ID", "TENCENT_SECRET_KEY", "TENCENT_REGION");

/** Extension → VoiceFormat, same mapping as packages/adapters/src/asr/tencent.ts. */
const VOICE_FORMAT: Record<string, string> = {
  ".wav": "wav",
  ".mp3": "mp3",
  ".m4a": "m4a",
  ".mp4": "m4a",
  ".webm": "ogg-opus",
};

const argPath = process.argv[2];
const lang = process.argv[3] ?? "zh";
const path = argPath ?? "apps/web/public/mock/tts-placeholder.wav";
const voiceFormat = VOICE_FORMAT[extname(path).toLowerCase()];
if (!voiceFormat || (lang !== "zh" && lang !== "en")) {
  console.error("Usage: asr.ts [clip.wav|mp3|m4a|mp4|webm] [zh|en]");
  process.exit(1);
}
const audio = readFileSync(path);

const json = (await tcCall({
  service: "asr",
  action: "SentenceRecognition",
  version: "2019-06-14",
  region: env.TENCENT_REGION!,
  secretId: env.TENCENT_SECRET_ID!,
  secretKey: env.TENCENT_SECRET_KEY!,
  payload: {
    EngSerViceType: `16k_${lang}`, // TODO(verify)
    SourceType: 1,
    VoiceFormat: voiceFormat,
    Data: audio.toString("base64"),
    DataLen: audio.length,
  },
})) as { Response?: { Result?: string } };

console.log("transcript:", JSON.stringify(json.Response?.Result ?? ""));
if (!argPath) {
  console.log("(silence in → empty transcript out is a PASS: auth + shape verified)");
}
