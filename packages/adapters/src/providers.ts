import { adapterEnv } from "./env";

export interface ProviderStatus {
  service: "llm" | "asr" | "tts" | "ocr" | "rtc" | "agent";
  provider: string;
  isMock: boolean;
}

/** Pure read of parsed env — safe to expose as JSON (no secrets). */
export function describeProviders(): ProviderStatus[] {
  const env = adapterEnv();
  return [
    { service: "llm", provider: env.LLM_PROVIDER, isMock: env.LLM_PROVIDER === "mock" },
    { service: "asr", provider: env.ASR_PROVIDER, isMock: env.ASR_PROVIDER === "mock" },
    { service: "tts", provider: env.TTS_PROVIDER, isMock: env.TTS_PROVIDER === "mock" },
    { service: "ocr", provider: env.OCR_PROVIDER, isMock: env.OCR_PROVIDER === "mock" },
    { service: "rtc", provider: env.RTC_PROVIDER, isMock: env.RTC_PROVIDER === "mock" },
    { service: "agent", provider: env.AGENT_PLATFORM, isMock: false },
  ];
}

/** Boot-time provider announcement — never let a mock masquerade as real (principle 2). */
export function logProviders(context: "web" | "worker" | "script"): void {
  const statuses = describeProviders();
  const summary = statuses.map((s) => `${s.service}=${s.provider}`).join(" ");
  const mockCount = statuses.filter((s) => s.isMock).length;
  const suffix =
    mockCount > 0 ? ` | MOCK MODE (${mockCount} mock providers)` : " | all real";
  console.log(`[adapters:${context}] ${summary}${suffix}`);
}
