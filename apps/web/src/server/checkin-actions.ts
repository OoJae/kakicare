import { prisma } from "@kakicare/db";
import {
  composeMoodAlert,
  latestMoodPerDay,
  shouldSendMoodAlert,
  type MoodTag,
} from "@kakicare/shared";
import { clearCheckinForce } from "./checkin-demo";

/**
 * Persist a check-in + evaluate the 3-low-days gentle note synchronously
 * (DECISIONS O6: the only transition that can create a new low is this write —
 * race-free, instantly demoable). Mood-note deduped to once per day.
 */
export async function persistCheckin(input: {
  seniorId: string;
  caregiverId: string;
  seniorName: string;
  transcript: string;
  moodTag: MoodTag;
}): Promise<{ persisted: boolean; moodAlertSent: boolean }> {
  const { seniorId, caregiverId, seniorName, transcript, moodTag } = input;
  try {
    await prisma.checkIn.create({ data: { seniorId, transcript, moodTag } });
    clearCheckinForce();
  } catch (err) {
    console.error("[checkin] persist failed (still thanking the senior)", err);
    return { persisted: false, moodAlertSent: false };
  }

  let moodAlertSent = false;
  try {
    const recent = await prisma.checkIn.findMany({
      where: { seniorId },
      orderBy: { createdAt: "desc" },
      take: 10,
    });
    if (shouldSendMoodAlert(latestMoodPerDay(recent))) {
      const dayStart = new Date();
      dayStart.setHours(0, 0, 0, 0);
      const alreadyToday = await prisma.alert.count({
        where: { seniorId, type: "mood", createdAt: { gte: dayStart } },
      });
      if (alreadyToday === 0) {
        const { title, body } = composeMoodAlert(seniorName);
        await prisma.alert.create({
          data: {
            seniorId,
            caregiverId,
            type: "mood",
            severity: "info",
            title,
            body,
            read: false,
          },
        });
        moodAlertSent = true;
      }
    }
  } catch (err) {
    console.error("[checkin] mood-note evaluation failed (check-in still saved)", err);
  }
  return { persisted: true, moodAlertSent };
}
