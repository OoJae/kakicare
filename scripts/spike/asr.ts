/**
 * Day-1 spike: Tencent ASR SentenceRecognition on the committed test wav
 * (silence — empty transcript still proves auth/region/shape work).
 *   pnpm tsx scripts/spike/asr.ts
 *
 * TODO(verify): EngSerViceType values per language, format params,
 * ap-singapore availability.
 */
import { readFileSync } from "node:fs";
import { requireEnv, tcCall } from "./_tc-common";

const env = requireEnv("TENCENT_SECRET_ID", "TENCENT_SECRET_KEY", "TENCENT_REGION");
const wav = readFileSync("apps/web/public/mock/tts-placeholder.wav");

const json = (await tcCall({
  service: "asr",
  action: "SentenceRecognition",
  version: "2019-06-14",
  region: env.TENCENT_REGION!,
  secretId: env.TENCENT_SECRET_ID!,
  secretKey: env.TENCENT_SECRET_KEY!,
  payload: {
    EngSerViceType: "16k_zh", // TODO(verify)
    SourceType: 1,
    VoiceFormat: "wav",
    Data: wav.toString("base64"),
    DataLen: wav.length,
  },
})) as { Response?: { Result?: string } };

console.log("transcript:", JSON.stringify(json.Response?.Result ?? ""));
console.log("(silence in → empty transcript out is a PASS: auth + shape verified)");
