import type { en } from "./en";

/**
 * On-screen Hokkien is a PLACEHOLDER set (guide §6.2: Hokkien is voice-out via
 * the phrase bank; screen text falls back to zh). Partial by design — t()
 * falls back to zh for missing keys.
 */
export const hokkien = {
  "verdict.HIGH": "这个是骗子的！(Chit-ê sī phiàn-tsú ê!)",
  "verdict.SAFE": "这个信息没问题 (Chit-ê bô būn-tê)",
} as const satisfies Partial<Record<keyof typeof en, string>>;
