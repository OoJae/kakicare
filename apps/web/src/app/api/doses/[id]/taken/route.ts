import { prisma } from "@kakicare/db";
import { composeResolutionAlert, type DoseTakenResponse } from "@kakicare/shared";
import { NextResponse } from "next/server";
import { getDemoPersona } from "@/server/demo-persona";

export const dynamic = "force-dynamic";

const timeLabel = (d: Date) =>
  d.toLocaleTimeString("en-SG", { hour: "numeric", minute: "2-digit" });

/**
 * TAKEN ✓ (guide §1.3 Flow B step 2). Guarded transition from
 * pending|escalated; double-taps are idempotent 200s. An escalated→taken
 * transition also sends the caregiver a dignified "all okay now" info alert
 * (DECISIONS M4 — completes the graduated-care arc).
 */
export async function POST(
  _req: Request,
  ctx: { params: Promise<{ id: string }> },
) {
  const { id } = await ctx.params;
  const fail: DoseTakenResponse = { ok: false, status: null, confirmedAt: null };

  try {
    const before = await prisma.doseLog.findUnique({
      where: { id },
      include: { medication: true },
    });
    if (!before) return NextResponse.json(fail);

    if (before.status === "taken") {
      // idempotent double-tap
      const res: DoseTakenResponse = {
        ok: true,
        status: "taken",
        confirmedAt: before.confirmedAt?.toISOString() ?? null,
      };
      return NextResponse.json(res);
    }

    const confirmedAt = new Date();
    const updated = await prisma.doseLog.updateMany({
      where: { id, status: { in: ["pending", "escalated"] } },
      data: { status: "taken", confirmedAt },
    });
    if (updated.count === 0) return NextResponse.json(fail); // missed = terminal history

    if (before.status === "escalated") {
      try {
        const persona = await getDemoPersona();
        if (persona) {
          const { title, body } = composeResolutionAlert({
            seniorName: persona.senior.name,
            medName: before.medication.name,
            timeLabel: timeLabel(before.scheduledAt),
          });
          await prisma.alert.create({
            data: {
              seniorId: persona.senior.id,
              caregiverId: persona.caregiver.id,
              type: "missed_dose",
              severity: "info",
              title,
              body,
              read: false,
            },
          });
        }
      } catch (err) {
        console.error("[doses/taken] resolution alert failed (dose still taken)", err);
      }
    }

    const res: DoseTakenResponse = {
      ok: true,
      status: "taken",
      confirmedAt: confirmedAt.toISOString(),
    };
    return NextResponse.json(res);
  } catch (err) {
    console.error("[doses/taken] failed", err);
    return NextResponse.json(fail);
  }
}
