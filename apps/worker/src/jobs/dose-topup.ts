import { prisma } from "@kakicare/db";
import { upcomingDoseTimes } from "@kakicare/shared";

/**
 * Ensure pending DoseLogs exist for every medication's remaining-today +
 * tomorrow times. Idempotent every minute via the (medicationId, scheduledAt)
 * unique + skipDuplicates; matters after midnight rollover and as the safety
 * net behind the save-path creation. Never creates past-due rows.
 */
export async function topUpDoseLogs(now: Date): Promise<number> {
  const medications = await prisma.medication.findMany();
  let created = 0;
  for (const med of medications) {
    const result = await prisma.doseLog.createMany({
      data: upcomingDoseTimes(med.times, now).map((scheduledAt) => ({
        medicationId: med.id,
        scheduledAt,
        status: "pending" as const,
      })),
      skipDuplicates: true,
    });
    created += result.count;
  }
  return created;
}
