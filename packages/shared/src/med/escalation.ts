import type { DoseStatus } from "../types/med";

/**
 * Pure escalation policy (guide §1.3 Flow B step 3) — the worker applies it,
 * unit tests own the truth table.
 */

export interface EscalationConfig {
  /** Critical dose unconfirmed for this many minutes → escalate + alert. */
  escalateAfterMin: number;
  /** Non-critical dose unconfirmed this long → mark missed (no alert; digest is Phase 3). */
  missedAfterMin: number;
  /** Anything older than this → mark missed SILENTLY (worker-reboot safety: never buzz about yesterday). */
  maxAgeMin: number;
}

export type OverdueAction = "escalate" | "miss" | "miss_silent" | "none";

export function classifyOverdueDose(
  dose: { scheduledAt: Date; status: DoseStatus; critical: boolean },
  now: Date,
  cfg: EscalationConfig,
): OverdueAction {
  if (dose.status !== "pending") return "none";
  const ageMin = (now.getTime() - dose.scheduledAt.getTime()) / 60_000;
  if (ageMin > cfg.maxAgeMin) return "miss_silent";
  if (dose.critical && ageMin > cfg.escalateAfterMin) return "escalate";
  if (!dose.critical && ageMin > cfg.missedAfterMin) return "miss";
  return "none";
}
