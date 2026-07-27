import { prisma } from "@kakicare/db";
import type { NextReminderResponse } from "@kakicare/shared";
import { NextResponse } from "next/server";

export const dynamic = "force-dynamic";

/**
 * Earliest due dose for the senior ReminderOverlay (polled ~15s). Multiple
 * due doses surface one at a time — take one, the next poll shows the next.
 * DB down → { db:false } and the poller keeps its last state.
 */
export async function GET() {
  try {
    const now = new Date();
    // Freshness window matches ESCALATE_MAX_AGE_MIN: doses older than 4h are
    // history (e.g. the seeded day-4 escalated dose) — never a live reminder.
    const oldest = new Date(now.getTime() - 240 * 60_000);
    const next = await prisma.doseLog.findFirst({
      where: {
        status: { in: ["pending", "escalated"] },
        scheduledAt: { lte: now, gte: oldest },
      },
      orderBy: { scheduledAt: "asc" },
      include: { medication: true },
    });
    const res: NextReminderResponse = {
      db: true,
      reminder: next
        ? {
            doseId: next.id,
            medName: next.medication.name,
            dose: next.medication.dose,
            scheduledAt: next.scheduledAt.toISOString(),
            overdueMin: Math.max(
              0,
              Math.floor((now.getTime() - next.scheduledAt.getTime()) / 60_000),
            ),
            critical: next.medication.critical,
            status: next.status === "escalated" ? "escalated" : "pending",
          }
        : null,
    };
    return NextResponse.json(res);
  } catch {
    const res: NextReminderResponse = { db: false, reminder: null };
    return NextResponse.json(res);
  }
}
