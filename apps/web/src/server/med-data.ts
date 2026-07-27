import { prisma } from "@kakicare/db";
import type { DoseStatus } from "@kakicare/shared";

export interface DoseRowDTO {
  doseId: string;
  medName: string;
  doseStr: string;
  timeLabel: string;
  scheduledAtIso: string;
  status: DoseStatus;
  confirmedAtLabel: string | null;
  critical: boolean;
  due: boolean;
}

const timeLabel = (d: Date) =>
  d.toLocaleTimeString("en-SG", { hour: "numeric", minute: "2-digit" });

/** Today's dose timeline for /senior/medicine. null = DB unreachable. */
export async function getTodayTimeline(): Promise<DoseRowDTO[] | null> {
  try {
    const now = new Date();
    const dayStart = new Date(now);
    dayStart.setHours(0, 0, 0, 0);
    const dayEnd = new Date(now);
    dayEnd.setHours(23, 59, 59, 999);

    const logs = await prisma.doseLog.findMany({
      where: { scheduledAt: { gte: dayStart, lte: dayEnd } },
      include: { medication: true },
      orderBy: { scheduledAt: "asc" },
    });
    return logs.map((log) => ({
      doseId: log.id,
      medName: log.medication.name,
      doseStr: log.medication.dose,
      timeLabel: timeLabel(log.scheduledAt),
      scheduledAtIso: log.scheduledAt.toISOString(),
      status: log.status,
      confirmedAtLabel: log.confirmedAt ? timeLabel(log.confirmedAt) : null,
      critical: log.medication.critical,
      due: log.status === "pending" && log.scheduledAt <= now,
    }));
  } catch {
    return null;
  }
}
