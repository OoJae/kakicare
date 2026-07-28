import { t } from "@kakicare/shared";
import Link from "next/link";
import { FamilyCallButton } from "@/components/senior/FamilyCallButton";
import { getDemoPersona } from "@/server/demo-persona";

export const dynamic = "force-dynamic";

export default async function FamilyPage() {
  const persona = await getDemoPersona();
  const lang = persona?.senior.preferredLang ?? "zh";
  const caregiverName = persona?.caregiver.name ?? "Mei Ling";
  const relation = persona?.caregiver.relation ?? "granddaughter";

  return (
    <main className="flex h-full flex-col gap-5 p-5">
      <h1 className="text-senior-lg font-bold">
        {t(lang, "senior.family.heading")}
        <span className="block text-senior-body font-normal text-ink/70">
          {t("en", "senior.family.heading")}
        </span>
      </h1>
      <div className="flex flex-1 flex-col items-center justify-center gap-3 rounded-3xl bg-white p-6">
        <span className="text-9xl" aria-hidden>
          👩
        </span>
        <p className="text-senior-xl font-bold">{caregiverName}</p>
        <p className="text-senior-body text-ink/60">孙女 · {relation}</p>
      </div>
      <FamilyCallButton lang={lang} caregiverName={caregiverName} />
      <Link
        href="/senior"
        className="min-h-touch flex items-center justify-center rounded-2xl border-2 border-ink/15 text-senior-body"
      >
        {t(lang, "senior.check.backHome")} · {t("en", "senior.check.backHome")}
      </Link>
    </main>
  );
}
