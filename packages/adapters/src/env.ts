import { z } from "zod";

export const AdapterEnvSchema = z.object({
  LLM_PROVIDER: z.enum(["mock", "hunyuan"]).default("mock"),
  ASR_PROVIDER: z.enum(["mock", "tencent"]).default("mock"),
  TTS_PROVIDER: z.enum(["mock", "tencent"]).default("mock"),
  OCR_PROVIDER: z.enum(["mock", "tencent"]).default("mock"),
  RTC_PROVIDER: z.enum(["mock", "trtc"]).default("mock"),
  AGENT_PLATFORM: z.enum(["code", "adp"]).default("code"),
});
export type AdapterEnv = z.infer<typeof AdapterEnvSchema>;

let cached: AdapterEnv | undefined;

/** Parsed once per process; real impls re-validate the specific keys THEY need. */
export function adapterEnv(): AdapterEnv {
  cached ??= AdapterEnvSchema.parse(process.env);
  return cached;
}
