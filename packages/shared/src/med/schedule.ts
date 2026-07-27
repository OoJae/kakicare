/**
 * Pure dose-schedule computation — shared by the web save-path and the
 * worker top-up job. No Date.now() inside: `now` is always injected.
 */

/** Local date of `now` + dayOffset at HH:MM. */
function at(now: Date, dayOffset: number, hhmm: string): Date {
  const [h, m] = hhmm.split(":");
  const d = new Date(now);
  d.setDate(d.getDate() + dayOffset);
  d.setHours(Number(h), Number(m), 0, 0);
  return d;
}

/**
 * Pending-dose instants to ensure exist: today's times still >= now
 * (past-today skipped — prevents insta-escalation of a freshly added med),
 * plus ALL of tomorrow's. Sorted ascending, deduped.
 */
export function upcomingDoseTimes(times: string[], now: Date): Date[] {
  const out = new Map<number, Date>();
  for (const time of times) {
    const today = at(now, 0, time);
    if (today >= now) out.set(today.getTime(), today);
    const tomorrow = at(now, 1, time);
    out.set(tomorrow.getTime(), tomorrow);
  }
  return [...out.values()].sort((a, b) => a.getTime() - b.getTime());
}

/** "AMLODIPINE tab" → "Amlodipine Tab" — upsert-key normalization absorbing OCR/LLM casing variance. */
export function normalizeDrugName(raw: string): string {
  return raw
    .trim()
    .toLowerCase()
    .split(/\s+/)
    .map((w) => (w.length > 0 ? w[0]!.toUpperCase() + w.slice(1) : w))
    .join(" ");
}
