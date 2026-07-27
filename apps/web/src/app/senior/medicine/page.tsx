import { t } from "@kakicare/shared";
import Link from "next/link";
import { MedicineTimeline } from "@/components/senior/MedicineTimeline";
import { getDemoPersona } from "@/server/demo-persona";
import { getTodayTimeline } from "@/server/med-data";

export const dynamic = "force-dynamic";

export default async function MedicinePage() {
  const [persona, timeline] = await Promise.all([getDemoPersona(), getTodayTimeline()]);
  const lang = persona?.senior.preferredLang ?? "zh";
  const caregiverName = persona?.caregiver.name ?? "Mei Ling";

  return (
    <main className="flex h-full flex-col gap-4 overflow-y-auto p-5">
      <h1 className="text-senior-lg font-bold">
        💊 {t(lang, "senior.med.today")}
        <span className="block text-senior-body font-normal text-ink/70">
          {t("en", "senior.med.today")}
        </span>
      </h1>
      {timeline === null ? (
        <p className="rounded-2xl bg-caution p-4 text-senior-body text-caution-ink">
          {t(lang, "senior.error.retry")}
        </p>
      ) : (
        <MedicineTimeline items={timeline} lang={lang} caregiverName={caregiverName} />
      )}
      <div className="mt-auto grid grid-cols-2 gap-3">
        <Link
          href="/senior/medicine/add"
          className="min-h-touch flex items-center justify-center rounded-2xl bg-kaki px-4 text-center text-senior-body font-bold text-white"
        >
          📷 {t(lang, "senior.med.addByPhoto")}
        </Link>
        <Link
          href="/senior"
          className="min-h-touch flex items-center justify-center rounded-2xl border-2 border-ink/15 text-senior-body"
        >
          {t(lang, "senior.check.backHome")}
        </Link>
      </div>
    </main>
  );
}
