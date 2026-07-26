import { logProviders } from "@kakicare/adapters";
import { prisma } from "@kakicare/db";
import cron from "node-cron";

/**
 * Proactive Engine host (guide §1.2). Phase 0: a heartbeat proving the
 * cron + DB + adapters wiring. Phase 2 adds dose reminders, missed-critical
 * escalation; Phase 3 adds daily check-ins + digests.
 */
logProviders("worker");

async function heartbeat(): Promise<void> {
  const now = new Date();
  try {
    const pendingDoses = await prisma.doseLog.count({
      where: { status: "pending", scheduledAt: { lte: now } },
    });
    console.log(
      `[worker] ${now.toISOString()} heartbeat — db ok, doses due now: ${pendingDoses}`,
    );
  } catch (err) {
    console.error(
      `[worker] ${now.toISOString()} heartbeat — db UNREACHABLE:`,
      err instanceof Error ? err.message.split("\n")[0] : err,
    );
  }
}

// Every minute — Phase 2 turns this into the dose-reminder scheduler.
cron.schedule("* * * * *", heartbeat);
console.log("[worker] Proactive Engine up — heartbeat every minute (Ctrl+C to stop)");
await heartbeat();
