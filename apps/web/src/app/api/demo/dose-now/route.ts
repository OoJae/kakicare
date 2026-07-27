import { prisma } from "@kakicare/db";
import { NextResponse } from "next/server";

export const dynamic = "force-dynamic";

/**
 * DEMO/e2e-only reminder trigger (DECISIONS M7): upserts a pending dose
 * scheduled "now" so the ReminderOverlay pops on cue and (if ignored with
 * ESCALATE_AFTER_MIN=1) the caregiver alert fires ~1 min later.
 * Hidden entirely (404) unless DEMO_MODE=true.
 */
export async function POST(req: Request) {
  if (process.env.DEMO_MODE !== "true") {
    return new NextResponse(null, { status: 404 });
  }

  const body = (await req.json().catch(() => ({}))) as { medName?: string };
  const medName = body.medName ?? "Metformin";

  try {
    const medication = await prisma.medication.findFirst({ where: { name: medName } });
    if (!medication) {
      return NextResponse.json({ ok: false, error: `no medication named ${medName}` });
    }
    const scheduledAt = new Date();
    scheduledAt.setSeconds(0, 0);
    const dose = await prisma.doseLog.upsert({
      where: {
        medicationId_scheduledAt: { medicationId: medication.id, scheduledAt },
      },
      update: { status: "pending", confirmedAt: null },
      create: { medicationId: medication.id, scheduledAt, status: "pending" },
    });
    return NextResponse.json({ ok: true, doseId: dose.id, scheduledAt: scheduledAt.toISOString() });
  } catch (err) {
    console.error("[demo/dose-now] failed", err);
    return NextResponse.json({ ok: false, error: "db error" });
  }
}
