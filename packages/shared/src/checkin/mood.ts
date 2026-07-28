import type { MoodTag } from "../types/checkin";

/**
 * Pure mood-streak logic (Flow C, guide §1.3: "3 consecutive low-mood days →
 * gentle caregiver note"). DAYS, not check-ins: a same-day re-check-in updates
 * that day's mood instead of manufacturing a streak.
 */

const dayKey = (d: Date) =>
  `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;

/** Collapse check-ins to the LATEST mood per local calendar day, newest day first. */
export function latestMoodPerDay(
  checkins: { moodTag: MoodTag; createdAt: Date }[],
): MoodTag[] {
  const byDay = new Map<string, { moodTag: MoodTag; createdAt: Date }>();
  for (const checkin of checkins) {
    const key = dayKey(checkin.createdAt);
    const existing = byDay.get(key);
    if (!existing || checkin.createdAt > existing.createdAt) {
      byDay.set(key, checkin);
    }
  }
  return [...byDay.entries()]
    .sort(([a], [b]) => b.localeCompare(a)) // newest day first
    .map(([, entry]) => entry.moodTag);
}

/** moods[0] = most recent day. True iff there are ≥3 days and the latest 3 are all low. */
export function shouldSendMoodAlert(moods: MoodTag[]): boolean {
  if (moods.length < 3) return false;
  return moods.slice(0, 3).every((mood) => mood === "low");
}
