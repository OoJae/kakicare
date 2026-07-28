import { shouldSendMoodAlert } from "../checkin/mood";
import type { MoodTag } from "../types/checkin";

/**
 * Daily digest composer — PURE and template-guarded (guide §9 Phase 3:
 * "dignified template-guarded tone"; LLM polish deferred with Hunyuan).
 * Never alarm words, never blame.
 */

export interface DigestInput {
  seniorName: string;
  dosesTaken: number;
  dosesTotal: number;
  /** Scam checks with HIGH verdict today. */
  scamsBlocked: number;
  /** latestMoodPerDay output, newest first. */
  lastMoods: MoodTag[];
  checkinDone: boolean;
}

const MOOD_LABEL: Record<MoodTag, string> = {
  cheerful: "cheerful 😊",
  ok: "ok 🙂",
  low: "a bit quiet",
};

export function composeDailyDigest(input: DigestInput): string {
  const { seniorName, dosesTaken, dosesTotal, scamsBlocked, lastMoods, checkinDone } = input;
  const segments: string[] = [];

  if (dosesTotal === 0) {
    segments.push("No medicine scheduled today");
  } else if (dosesTaken >= dosesTotal) {
    segments.push(`${seniorName} took all his medicine today ✓`);
  } else {
    segments.push(
      `${seniorName} took ${dosesTaken} of ${dosesTotal} doses — Kaki reminded him about the rest`,
    );
  }

  if (scamsBlocked === 0) {
    segments.push("no scam messages today");
  } else if (scamsBlocked === 1) {
    segments.push("1 scam SMS blocked and handled");
  } else {
    segments.push(`${scamsBlocked} scam messages blocked and handled`);
  }

  if (shouldSendMoodAlert(lastMoods)) {
    segments.push("he's sounded a bit low lately — a call from you would mean a lot");
  } else if (!checkinDone) {
    segments.push("no check-in yet this morning");
  } else if (lastMoods[0]) {
    segments.push(`morning check-in: ${MOOD_LABEL[lastMoods[0]]}`);
  }

  return segments.join(" · ");
}
