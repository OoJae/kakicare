import { prisma } from "@kakicare/db";
import type { CheckinPendingResponse } from "@kakicare/shared";
import { NextResponse } from "next/server";
import { checkinForcedAt } from "@/server/checkin-demo";

export const dynamic = "force-dynamic";

/**
 * Derived pending state (DECISIONS O6): no CheckIn today AND now ≥ 09:00
 * local, OR the demo force is armed with no reply yet. Web-poll only —
 * no worker involvement (M6 precedent).
 */
export async function GET() {
  try {
    const now = new Date();
    const dayStart = new Date(now);
    dayStart.setHours(0, 0, 0, 0);

    const todayCount = await prisma.checkIn.count({
      where: { createdAt: { gte: dayStart } },
    });

    const natural = todayCount === 0 && now.getHours() >= 9;

    const forcedAt = checkinForcedAt();
    let forced = false;
    if (forcedAt !== null) {
      const sinceForce = await prisma.checkIn.count({
        where: { createdAt: { gte: new Date(forcedAt) } },
      });
      forced = sinceForce === 0;
    }

    const res: CheckinPendingResponse = { db: true, pending: natural || forced };
    return NextResponse.json(res);
  } catch {
    const res: CheckinPendingResponse = { db: false, pending: false };
    return NextResponse.json(res);
  }
}
