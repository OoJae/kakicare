import { t } from "@kakicare/shared";

export function NextDoseCard({
  medication,
  dose,
  time,
}: {
  medication: string | null;
  dose: string | null;
  time: string | null;
}) {
  return (
    <section className="rounded-2xl bg-white/80 px-6 py-4 text-center shadow-sm">
      <p className="text-senior-body text-ink/70">
        {t("zh", "senior.home.nextDose")} · {t("en", "senior.home.nextDose")}
      </p>
      {medication ? (
        <p className="text-senior-lg font-bold">
          💊 {medication} {dose} — {time}
        </p>
      ) : (
        <p className="text-senior-lg font-bold">✓ All done for today!</p>
      )}
    </section>
  );
}
