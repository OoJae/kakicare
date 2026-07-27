import { prisma } from "@kakicare/db";
import type { AlertDTO } from "@kakicare/shared";

/**
 * Single query path for the alert feed — used by GET /api/alerts (poller)
 * and the /care server page (initial render).
 */
export async function getAlertFeed(): Promise<{
  db: boolean;
  alerts: AlertDTO[];
  unread: number;
}> {
  try {
    const [alerts, unread] = await Promise.all([
      prisma.alert.findMany({ orderBy: { createdAt: "desc" }, take: 10 }),
      prisma.alert.count({ where: { read: false } }),
    ]);
    return {
      db: true,
      alerts: alerts.map((a) => ({
        id: a.id,
        type: a.type,
        severity: a.severity,
        title: a.title,
        body: a.body,
        read: a.read,
        createdAt: a.createdAt.toISOString(),
      })),
      unread,
    };
  } catch {
    return { db: false, alerts: [], unread: 0 };
  }
}
