import type { SpokenLang } from "@kakicare/shared";
import { fnv1a } from "../hash";
import type { AsrClient, AsrResult } from "./types";

/**
 * Index 0 is the hero gov-impersonation SMS read aloud — buffers under
 * HERO_THRESHOLD bytes (any trivial dev/test recording) short-circuit to it
 * so the default dev path drives Flow A. Pinned by unit test.
 */
export const MOCK_TRANSCRIPTS: readonly string[] = [
  "Singapore Police Force say my NRIC used for money laundering, ask me to call officer and transfer my savings to safety account. Got reference number SPF-2026-08814.",
  "Kaki, help me check this message can or not?",
  "我吃药了。",
  "Call Mei Ling for me.",
  "Good morning Kaki, today I feel quite good.",
];

const HERO_THRESHOLD_BYTES = 16;

export class MockAsrClient implements AsrClient {
  readonly provider = "mock" as const;

  async transcribe(audio: Buffer, lang: SpokenLang): Promise<AsrResult> {
    const index =
      audio.length < HERO_THRESHOLD_BYTES
        ? 0
        : fnv1a(audio) % MOCK_TRANSCRIPTS.length;
    const transcript = MOCK_TRANSCRIPTS[index] ?? MOCK_TRANSCRIPTS[0]!;
    return { transcript, confidence: 0.95, lang };
  }
}
