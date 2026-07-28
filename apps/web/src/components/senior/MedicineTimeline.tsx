"use client";

import { DoseTakenResponseSchema, t, type Lang } from "@kakicare/shared";
import { useRouter } from "next/navigation";
import { useState } from "react";
import type { DoseRowDTO } from "@/server/med-data";

/**
 * Today's dose timeline (guide §7 screen 3). Row states:
 * due → giant TAKEN ✓; taken → green done; escalated → red tint, family
 * looped in, button still active (dignified: door stays open); missed →
 * gray terminal, no guilt copy.
 */
export function MedicineTimeline({
  items,
  lang,
  caregiverName,
}: {
  items: DoseRowDTO[];
  lang: Lang;
  caregiverName: string;
}) {
  if (items.length === 0) {
    return (
      <p className="rounded-2xl bg-white p-5 text-senior-body">
        {t(lang, "senior.med.empty")}
      </p>
    );
  }
  return (
    <ul className="space-y-3">
      {items.map((item) => (
        <DoseRow key={item.doseId} item={item} lang={lang} caregiverName={caregiverName} />
      ))}
    </ul>
  );
}

function DoseRow({
  item,
  lang,
  caregiverName,
}: {
  item: DoseRowDTO;
  lang: Lang;
  caregiverName: string;
}) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [failed, setFailed] = useState(false);
  const [localTaken, setLocalTaken] = useState(false);

  const status = localTaken ? "taken" : item.status;
  const showButton = !localTaken && (item.due || item.status === "escalated");

  async function take() {
    setBusy(true);
    setFailed(false);
    try {
      const res = await fetch(`/api/doses/${item.doseId}/taken`, {
        method: "POST",
        signal: AbortSignal.timeout(8_000),
      });
      const parsed = DoseTakenResponseSchema.parse(await res.json());
      if (parsed.ok && parsed.status === "taken") {
        setLocalTaken(true);
        router.refresh();
      } else {
        setFailed(true);
      }
    } catch {
      setFailed(true);
    } finally {
      setBusy(false);
    }
  }

  const tone =
    status === "taken"
      ? "bg-safe/10"
      : status === "escalated"
        ? "bg-danger/10"
        : status === "missed"
          ? "bg-slate-100 opacity-70"
          : "bg-white";

  return (
    <li
      data-testid="dose-row"
      data-status={status}
      className={`flex items-center gap-4 rounded-2xl p-4 ${tone}`}
    >
      <div className="flex-1">
        <p className="text-senior-body font-semibold">
          {status === "taken" ? "✓ " : "⏰ "}
          {item.timeLabel} — {item.medName} {item.doseStr}
        </p>
        {item.critical ? (
          <p className="text-lg text-kaki">{t(lang, "senior.med.critical")}</p>
        ) : null}
        {status === "taken" && (item.confirmedAtLabel || localTaken) ? (
          <p className="text-lg text-safe">
            {t(lang, "senior.med.takenAt").replace("{time}", item.confirmedAtLabel ?? item.timeLabel)}
          </p>
        ) : null}
        {status === "escalated" ? (
          <p className="text-senior-body text-danger">
            {t(lang, "senior.med.escalated").replace("{name}", caregiverName)}
          </p>
        ) : null}
        {status === "missed" ? (
          <p className="text-lg text-ink/60">{t(lang, "senior.med.missed")}</p>
        ) : null}
        {status === "pending" && !item.due ? (
          <p className="text-lg text-ink/60">
            {t(lang, "senior.med.upcoming").replace("{time}", item.timeLabel)}
          </p>
        ) : null}
        {failed ? (
          <p aria-live="polite" className="text-senior-body text-danger">
            {t(lang, "senior.error.retry")}
          </p>
        ) : null}
      </div>
      {showButton ? (
        <button
          type="button"
          disabled={busy}
          onClick={() => void take()}
          className="min-h-touch min-w-touch rounded-2xl bg-kaki px-6 text-senior-body font-bold text-white active:scale-95 disabled:opacity-40"
        >
          {t(lang, "senior.med.taken")}
        </button>
      ) : null}
    </li>
  );
}
