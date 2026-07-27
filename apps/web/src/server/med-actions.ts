import { prisma } from "@kakicare/db";
import {
  normalizeDrugName,
  upcomingDoseTimes,
  type MedParse,
} from "@kakicare/shared";

/**
 * Save a confirmed regimen (Flow B step 2): upsert on (seniorId, name) —
 * re-photographing the same label updates, never duplicates — then reconcile
 * pending DoseLogs: remove future pendings whose HH:MM is no longer in the
 * schedule (ghost-reminder cleanup), create today's-remaining + tomorrow's.
 */
export async function saveMedicationWithSchedule(
  seniorId: string,
  parsed: MedParse,
  now: Date,
): Promise<{ medicationId: string; dosesCreated: number }> {
  const name = normalizeDrugName(parsed.drug);

  return prisma.$transaction(async (tx) => {
    const medication = await tx.medication.upsert({
      where: { seniorId_name: { seniorId, name } },
      update: { dose: parsed.dose, times: parsed.times, critical: parsed.critical },
      create: {
        seniorId,
        name,
        dose: parsed.dose,
        times: parsed.times,
        critical: parsed.critical,
      },
    });

    // hh:mm of a Date in local time, matching times[] entries
    const hhmm = (d: Date) =>
      `${String(d.getHours()).padStart(2, "0")}:${String(d.getMinutes()).padStart(2, "0")}`;

    const stale = await tx.doseLog.findMany({
      where: { medicationId: medication.id, status: "pending", scheduledAt: { gte: now } },
    });
    const staleIds = stale
      .filter((d) => !parsed.times.includes(hhmm(d.scheduledAt)))
      .map((d) => d.id);
    if (staleIds.length > 0) {
      await tx.doseLog.deleteMany({ where: { id: { in: staleIds } } });
    }

    const created = await tx.doseLog.createMany({
      data: upcomingDoseTimes(parsed.times, now).map((scheduledAt) => ({
        medicationId: medication.id,
        scheduledAt,
        status: "pending" as const,
      })),
      skipDuplicates: true,
    });

    return { medicationId: medication.id, dosesCreated: created.count };
  });
}
