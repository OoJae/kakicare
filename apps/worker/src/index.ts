import { logProviders } from "@kakicare/adapters";
import { prisma } from "@kakicare/db";
import cron from "node-cron";
import { escalationConfig } from "./env";
import { topUpDoseLogs } from "./jobs/dose-topup";
import { escalateOverdueDoses } from "./jobs/escalation";

/**
 * Proactive Engine v1 (guide §1.2): every-minute tick = dose-log top-up →
 * missed-critical escalation. DB-only — reminder SURFACING is the web app's
 * 15s poll of /api/reminders/next. Phase 3 adds check-ins + digests.
 */
logProviders("worker");
const cfg = escalationConfig();
console.log(
  `[worker] Proactive Engine v1 — escalate critical after ${cfg.escalateAfterMin}min, ` +
    `miss non-critical after ${cfg.missedAfterMin}min, silent-miss after ${cfg.maxAgeMin}min`,
);

async function tick(): Promise<void> {
  const now = new Date();
  try {
    const created = await topUpDoseLogs(now);
    const { escalated, missed } = await escalateOverdueDoses(now, cfg);
    const dueNow = await prisma.doseLog.count({
      where: { status: "pending", scheduledAt: { lte: now } },
    });
    console.log(
      `[worker] ${now.toISOString()} tick — topup:+${created} escalated:${escalated} missed:${missed} due-now:${dueNow}`,
    );
  } catch (err) {
    console.error(
      `[worker] ${now.toISOString()} tick failed:`,
      err instanceof Error ? err.message.split("\n")[0] : err,
    );
  }
}

cron.schedule("* * * * *", () => void tick());
console.log("[worker] up — tick every minute (Ctrl+C to stop)");
await tick();
