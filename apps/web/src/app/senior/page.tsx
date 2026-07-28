import { prisma } from "@kakicare/db";
import { t } from "@kakicare/shared";
import { HomeMicFlow } from "@/components/senior/HomeMicFlow";
import { NextDoseCard } from "@/components/senior/NextDoseCard";
import { TileLink } from "@/components/senior/TileLink";
import { getDemoPersona } from "@/server/demo-persona";

export const dynamic = "force-dynamic";

async function getNextDose() {
  try {
    const next = await prisma.doseLog.findFirst({
      where: { status: "pending", scheduledAt: { gte: new Date() } },
      orderBy: { scheduledAt: "asc" },
      include: { medication: true },
    });
    if (!next) return { medication: null, dose: null, time: null };
    return {
      medication: next.medication.name,
      dose: next.medication.dose,
      time: next.scheduledAt.toLocaleTimeString("en-SG", {
        hour: "numeric",
        minute: "2-digit",
      }),
    };
  } catch {
    // DB down must never crash the senior screen (§7: graceful everywhere)
    return { medication: null, dose: null, time: null };
  }
}

export default async function SeniorHome() {
  const [nextDose, persona] = await Promise.all([getNextDose(), getDemoPersona()]);
  return (
    <main className="grid h-full grid-rows-[auto_1fr_auto] gap-4 p-5">
      <div className="space-y-3">
        <h1 className="text-center text-senior-lg font-bold">
          {t("zh", "senior.home.greeting")}
        </h1>
        <NextDoseCard {...nextDose} />
      </div>
      <div className="flex items-center justify-center">
        <HomeMicFlow
          lang={persona?.senior.preferredLang ?? "zh"}
          dialectVoiceEnabled={persona?.senior.dialectVoiceEnabled ?? true}
        />
      </div>
      <nav className="grid grid-cols-3 gap-3" aria-label="Main">
        <TileLink
          href="/senior/check"
          emoji="📩"
          labelZh={t("zh", "senior.tile.checkMessage")}
          labelEn={t("en", "senior.tile.checkMessage")}
        />
        <TileLink
          href="/senior/medicine"
          emoji="💊"
          labelZh={t("zh", "senior.tile.myMedicine")}
          labelEn={t("en", "senior.tile.myMedicine")}
        />
        <TileLink
          href="/senior/family"
          emoji="📞"
          labelZh={t("zh", "senior.tile.family")}
          labelEn={t("en", "senior.tile.family")}
        />
      </nav>
    </main>
  );
}
