import { prisma } from "@kakicare/db";
import type { OrchestratorContext } from "@kakicare/shared";
import type { DemoPersona } from "./demo-persona";

const timeLabel = (d: Date) =>
  d.toLocaleTimeString("en-SG", { hour: "numeric", minute: "2-digit" });

/**
 * Server-derived trusted context for the orchestrator (DECISIONS O1).
 * Every sub-query individually try/caught — missing fields degrade gracefully.
 */
export async function buildOrchestratorContext(
  persona: DemoPersona,
): Promise<OrchestratorContext> {
  const ctx: OrchestratorContext = {
    seniorName: persona.senior.name,
    seniorLang: persona.senior.preferredLang,
    caregiverName: persona.caregiver.name,
  };
  try {
    const next = await prisma.doseLog.findFirst({
      where: { status: "pending", scheduledAt: { gte: new Date() } },
      orderBy: { scheduledAt: "asc" },
      include: { medication: true },
    });
    if (next) {
      ctx.nextDose = {
        medName: next.medication.name,
        dose: next.medication.dose,
        timeLabel: timeLabel(next.scheduledAt),
      };
    }
  } catch {
    /* absent field is fine */
  }
  try {
    ctx.recentScamCount = await prisma.scamCheck.count({
      where: { createdAt: { gte: new Date(Date.now() - 7 * 86_400_000) } },
    });
  } catch {
    /* absent field is fine */
  }
  return ctx;
}
