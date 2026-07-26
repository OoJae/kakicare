/**
 * Day-1 spike: Tencent TTS TextToVoice, one zh sentence → scratch/spike-tts.mp3.
 *   pnpm tsx scripts/spike/tts.ts
 *
 * TODO(verify): voice type ids (zh female assumed 101001), Minnan/Hokkien or
 * Cantonese voice availability, ap-singapore product availability.
 */
import { mkdirSync, writeFileSync } from "node:fs";
import { requireEnv, tcCall } from "./_tc-common";

const env = requireEnv("TENCENT_SECRET_ID", "TENCENT_SECRET_KEY", "TENCENT_REGION");

const json = (await tcCall({
  service: "tts",
  action: "TextToVoice",
  version: "2019-08-23",
  region: env.TENCENT_REGION!,
  secretId: env.TENCENT_SECRET_ID!,
  secretKey: env.TENCENT_SECRET_KEY!,
  payload: {
    Text: "你好，我是Kaki，阿公的守护者。",
    SessionId: "kakicare-spike-1",
    VoiceType: 101001, // TODO(verify) current zh voice ids
    Codec: "mp3",
  },
})) as { Response?: { Audio?: string } };

const audio = json.Response?.Audio;
if (!audio) {
  console.error("No Audio field in response:", JSON.stringify(json).slice(0, 400));
  process.exit(1);
}
mkdirSync("scratch", { recursive: true });
writeFileSync("scratch/spike-tts.mp3", Buffer.from(audio, "base64"));
console.log("wrote scratch/spike-tts.mp3 — play it to confirm.");
