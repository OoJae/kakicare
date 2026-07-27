import { z } from "zod";
import type { EscalationConfig } from "@kakicare/shared";

const WorkerEnvSchema = z.object({
  /** Critical dose unconfirmed this long → escalate + caregiver alert. Demo sets 1. */
  ESCALATE_AFTER_MIN: z.coerce.number().int().positive().default(30),
  /** Non-critical dose unconfirmed this long → missed (no alert). */
  MISSED_AFTER_MIN: z.coerce.number().int().positive().default(120),
  /** Anything older → missed silently (reboot safety — never buzz about yesterday). */
  ESCALATE_MAX_AGE_MIN: z.coerce.number().int().positive().default(240),
});

export function escalationConfig(): EscalationConfig {
  const env = WorkerEnvSchema.parse(process.env);
  return {
    escalateAfterMin: env.ESCALATE_AFTER_MIN,
    missedAfterMin: env.MISSED_AFTER_MIN,
    maxAgeMin: env.ESCALATE_MAX_AGE_MIN,
  };
}
