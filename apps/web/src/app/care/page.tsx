import { prisma, type CheckIn } from "@kakicare/db";
import {
  composeDailyDigest,
  latestMoodPerDay,
  t,
  type AlertDTO,
} from "@kakicare/shared";
import { AlertFeed } from "@/components/care/AlertFeed";
import { DigestCard } from "@/components/care/DigestCard";
import { OverviewCard } from "@/components/care/OverviewCard";
import { getAlertFeed } from "@/server/alerts";
import { getDemoPersona } from "@/server/demo-persona";

export const dynamic = "force-dynamic";

const MOOD_DISPLAY: Record<CheckIn["moodTag"], string> = {
  cheerful: "😊 cheerful",
  ok: "🙂 ok",
  low: "😔 a bit low",
};

interface CareData {
  dosesTaken: number;
  dosesTotal: number;
  lastCheckIn: CheckIn | null;
  scamCount: number;
  alerts: AlertDTO[];
  unread: number;
  digest: string;
}

async function getCareData(): Promise<CareData | null> {
  try {
    const now = new Date();
    const dayStart = new Date(now);
    dayStart.setHours(0, 0, 0, 0);
    const dayEnd = new Date(now);
    dayEnd.setHours(23, 59, 59, 999);
    const weekAgo = new Date(now.getTime() - 7 * 86_400_000);

    const [todayLogs, lastCheckIn, scamCount, scamsToday, recentCheckins, feed, persona] =
      await Promise.all([
        prisma.doseLog.findMany({
          where: { scheduledAt: { gte: dayStart, lte: dayEnd } },
        }),
        prisma.checkIn.findFirst({ orderBy: { createdAt: "desc" } }),
        prisma.scamCheck.count({ where: { createdAt: { gte: weekAgo } } }),
        prisma.scamCheck.count({
          where: { createdAt: { gte: dayStart }, verdict: "HIGH" },
        }),
        prisma.checkIn.findMany({ orderBy: { createdAt: "desc" }, take: 10 }),
        getAlertFeed(),
        getDemoPersona(),
      ]);
    if (!feed.db) return null;
    const lastMoods = latestMoodPerDay(recentCheckins);
    return {
      dosesTaken: todayLogs.filter((d) => d.status === "taken").length,
      dosesTotal: todayLogs.length,
      lastCheckIn,
      scamCount,
      alerts: feed.alerts,
      unread: feed.unread,
      digest: composeDailyDigest({
        seniorName: persona?.senior.name ?? "Ah Gong",
        dosesTaken: todayLogs.filter((d) => d.status === "taken").length,
        dosesTotal: todayLogs.length,
        scamsBlocked: scamsToday,
        lastMoods,
        checkinDone:
          lastCheckIn !== null && lastCheckIn.createdAt >= dayStart,
      }),
    };
  } catch {
    return null;
  }
}

export default async function CareDashboard() {
  const data = await getCareData();
  if (!data) {
    return (
      <p className="rounded-lg bg-amber-50 p-4 text-sm text-amber-800">
        Database unreachable — run <code>pnpm db:up</code> then <code>pnpm seed</code>.
      </p>
    );
  }
  return (
    <div className="space-y-6">
      <section className="grid grid-cols-1 gap-4 sm:grid-cols-3">
        <OverviewCard
          label={t("en", "care.overview.doses")}
          value={`${data.dosesTaken}/${data.dosesTotal} ✓`}
          sub="taken today"
        />
        <OverviewCard
          label={t("en", "care.overview.lastCheckIn")}
          value={data.lastCheckIn ? MOOD_DISPLAY[data.lastCheckIn.moodTag] : "—"}
          sub={
            data.lastCheckIn
              ? data.lastCheckIn.createdAt.toLocaleString("en-SG", {
                  weekday: "short",
                  hour: "numeric",
                  minute: "2-digit",
                })
              : undefined
          }
        />
        <OverviewCard
          label={t("en", "care.overview.scamAttempts")}
          value={String(data.scamCount)}
          sub="blocked & handled"
        />
      </section>
      <DigestCard digest={data.digest} />
      <AlertFeed initialAlerts={data.alerts} initialUnread={data.unread} />
    </div>
  );
}
