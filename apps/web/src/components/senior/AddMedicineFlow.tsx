"use client";

import {
  MedLabelResponseSchema,
  SaveMedicationResponseSchema,
  t,
  type Lang,
  type MedParse,
} from "@kakicare/shared";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useRef, useState } from "react";

type FlowState =
  | { phase: "capture" }
  | { phase: "reading" }
  | { phase: "confirm"; parsed: MedParse }
  | { phase: "saving"; parsed: MedParse }
  | { phase: "saved" }
  | { phase: "error"; key: "senior.med.photoFailed" | "senior.error.retry" };

/**
 * Flow B (guide §1.3): photo → OCR+parse (no writes) → BIG confirm screen →
 * save. Every phase ≤2 choices (§7); parse failure degrades to "one more
 * photo ah?" — never a form.
 */
export function AddMedicineFlow({ lang }: { lang: Lang }) {
  const [state, setState] = useState<FlowState>({ phase: "capture" });
  const inputRef = useRef<HTMLInputElement>(null);
  const router = useRouter();

  async function onFile(file: File) {
    setState({ phase: "reading" });
    try {
      const res = await fetch("/api/med-label", {
        method: "POST",
        headers: { "content-type": file.type || "image/jpeg" },
        body: file,
        signal: AbortSignal.timeout(20_000),
      });
      const parsed = MedLabelResponseSchema.parse(await res.json());
      if (parsed.ok) {
        setState({ phase: "confirm", parsed: parsed.parsed });
      } else {
        setState({ phase: "error", key: "senior.med.photoFailed" });
      }
    } catch {
      setState({ phase: "error", key: "senior.med.photoFailed" });
    }
  }

  async function save(parsed: MedParse) {
    setState({ phase: "saving", parsed });
    try {
      const res = await fetch("/api/medications", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify(parsed),
        signal: AbortSignal.timeout(10_000),
      });
      const out = SaveMedicationResponseSchema.parse(await res.json());
      if (out.ok) {
        router.refresh();
        setState({ phase: "saved" });
      } else {
        setState({ phase: "error", key: "senior.error.retry" });
      }
    } catch {
      setState({ phase: "error", key: "senior.error.retry" });
    }
  }

  if (state.phase === "capture") {
    return (
      <div className="flex h-full flex-col items-center justify-center gap-6 p-5">
        <p className="text-center text-senior-lg font-bold">
          {t(lang, "senior.med.photoHint")}
        </p>
        <p className="text-senior-body text-ink/70">{t("en", "senior.med.photoHint")}</p>
        {/* sr-only (not display:none) keeps Playwright setInputFiles working */}
        <input
          ref={inputRef}
          type="file"
          accept="image/*"
          capture="environment"
          className="sr-only"
          data-testid="med-photo-input"
          onChange={(e) => {
            const file = e.target.files?.[0];
            if (file) void onFile(file);
          }}
        />
        <button
          type="button"
          onClick={() => inputRef.current?.click()}
          className="min-h-touch w-full rounded-2xl bg-kaki py-6 text-senior-lg font-bold text-white"
        >
          📷 {t(lang, "senior.med.addByPhoto")}
        </button>
        <Link
          href="/senior/medicine"
          className="min-h-touch flex w-full items-center justify-center rounded-2xl border-2 border-ink/15 text-senior-body"
        >
          {t(lang, "senior.check.backHome")}
        </Link>
      </div>
    );
  }

  if (state.phase === "reading" || state.phase === "saving") {
    const key = state.phase === "reading" ? "senior.med.reading" : "senior.loading";
    return (
      <div className="flex h-full flex-col items-center justify-center gap-4 p-5">
        <p className="text-senior-lg font-bold">
          {t(lang, key)}
          <span className="motion-safe:animate-pulse"> ●</span>
          <span className="motion-safe:animate-pulse [animation-delay:200ms]"> ●</span>
          <span className="motion-safe:animate-pulse [animation-delay:400ms]"> ●</span>
        </p>
        <p className="text-senior-body text-ink/70">{t("en", key)}</p>
      </div>
    );
  }

  if (state.phase === "confirm") {
    const { parsed } = state;
    return (
      <div className="flex h-full flex-col gap-4 p-5" data-testid="med-confirm">
        <h1 className="text-senior-lg font-bold">{t(lang, "senior.med.confirmHeading")}</h1>
        <div className="flex-1 rounded-2xl bg-white p-5">
          <p className="text-senior-xl font-bold">
            💊 {parsed.drug} {parsed.dose}
          </p>
          <div className="mt-3 flex flex-wrap gap-2">
            {parsed.times.map((time) => (
              <span
                key={time}
                className="rounded-full bg-warm px-4 py-2 text-senior-body font-semibold"
              >
                ⏰ {time}
              </span>
            ))}
          </div>
          <p className="mt-3 text-senior-body text-ink/70">{parsed.frequency}</p>
          {parsed.critical ? (
            <p className="mt-2 inline-block rounded-full bg-danger/10 px-4 py-1 text-senior-body font-semibold text-danger">
              {t(lang, "senior.med.critical")}
            </p>
          ) : null}
        </div>
        <button
          type="button"
          onClick={() => void save(parsed)}
          className="min-h-touch w-full rounded-2xl bg-safe text-senior-body font-bold text-white"
        >
          {t(lang, "senior.med.confirmSave")}
        </button>
        <button
          type="button"
          onClick={() => setState({ phase: "capture" })}
          className="min-h-touch w-full rounded-2xl border-2 border-ink/15 text-senior-body"
        >
          {t(lang, "senior.med.confirmRetake")}
        </button>
      </div>
    );
  }

  if (state.phase === "saved") {
    return (
      <div className="flex h-full flex-col items-center justify-center gap-6 p-5">
        <p className="text-center text-senior-lg font-bold text-safe">
          {t(lang, "senior.med.saved")}
        </p>
        <p className="text-senior-body text-ink/70">{t("en", "senior.med.saved")}</p>
        <Link
          href="/senior/medicine"
          data-testid="med-saved-back"
          className="min-h-touch flex w-full items-center justify-center rounded-2xl bg-kaki text-senior-body font-bold text-white"
        >
          💊 {t(lang, "senior.med.today")}
        </Link>
      </div>
    );
  }

  // error
  return (
    <div className="flex h-full flex-col items-center justify-center gap-6 p-5">
      <p className="text-center text-senior-lg font-bold">{t(lang, state.key)}</p>
      <button
        type="button"
        onClick={() => setState({ phase: "capture" })}
        className="min-h-touch w-full rounded-2xl bg-kaki text-senior-body font-bold text-white"
      >
        {t(lang, "senior.med.confirmRetake")}
      </button>
      <Link
        href="/senior/medicine"
        className="min-h-touch flex w-full items-center justify-center rounded-2xl border-2 border-ink/15 text-senior-body"
      >
        {t(lang, "senior.check.backHome")}
      </Link>
    </div>
  );
}
