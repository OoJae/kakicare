/**
 * DEMO-only in-memory check-in force (DECISIONS O6): create-nothing-until-
 * reply. The senior's actual reply creates the CheckIn row, which self-clears
 * the force. Dev-restart clears the flag (re-trigger = one curl) — same
 * accepted class as the scam-check dedupe Map.
 */
const store = globalThis as unknown as { __kakiCheckinForcedAt?: number | null };

export function forceCheckinNow(): void {
  store.__kakiCheckinForcedAt = Date.now();
}

export function checkinForcedAt(): number | null {
  return store.__kakiCheckinForcedAt ?? null;
}

export function clearCheckinForce(): void {
  store.__kakiCheckinForcedAt = null;
}
