import { prisma } from "@kakicare/db";
import {
  classifyOverdueDose,
  composeEscalationAlert,
  type EscalationConfig,
} from "@kakicare/shared";

const timeLabel = (d: Date) =>
  d.toLocaleTimeString("en-SG", { hour: "numeric", minute: "2-digit" });

/**
 * Missed-critical escalation (guide §1.3 Flow B step 3). The alert is created
 * ONLY when this process wins the pending→escalated transition
 * (updateMany count === 1) — race-safe dedupe across worker restarts.
 */
export async function escalateOverdueDoses(
  now: Date,
  cfg: EscalationConfig,
): Promise<{ escalated: number; missed: number }> {
  const cutoff = new Date(
    now.getTime() - Math.min(cfg.escalateAfterMin, cfg.missedAfterMin) * 60_000,
  );
  const overdue = await prisma.doseLog.findMany({
    where: { status: "pending", scheduledAt: { lt: cutoff } },
    include: {
      medication: {
        include: { senior: { include: { caregivers: true } } },
      },
    },
  });

  let escalated = 0;
  let missed = 0;
  for (const dose of overdue) {
    const action = classifyOverdueDose(
      { scheduledAt: dose.scheduledAt, status: dose.status, critical: dose.medication.critical },
      now,
      cfg,
    );
    if (action === "miss" || action === "miss_silent") {
      await prisma.doseLog.updateMany({
        where: { id: dose.id, status: "pending" },
        data: { status: "missed" },
      });
      missed++;
      continue;
    }
    if (action !== "escalate") continue;

    const transition = await prisma.doseLog.updateMany({
      where: { id: dose.id, status: "pending" },
      data: { status: "escalated" },
    });
    if (transition.count !== 1) continue; // lost the race — someone else alerted

    escalated++;
    const caregiver = dose.medication.senior.caregivers[0];
    if (!caregiver) continue;
    try {
      const { title, body } = composeEscalationAlert({
        seniorName: dose.medication.senior.name,
        medName: dose.medication.name,
        timeLabel: timeLabel(dose.scheduledAt),
        overdueMin: Math.floor((now.getTime() - dose.scheduledAt.getTime()) / 60_000),
      });
      await prisma.alert.create({
        data: {
          seniorId: dose.medication.seniorId,
          caregiverId: caregiver.id,
          type: "missed_dose",
          severity: "urgent",
          title,
          body,
          read: false,
        },
      });
    } catch (err) {
      console.error("[worker] escalation alert write failed", err);
    }
  }
  return { escalated, missed };
}
