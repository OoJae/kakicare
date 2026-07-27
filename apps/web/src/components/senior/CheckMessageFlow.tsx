"use client";

import {
  ScamCheckResponseSchema,
  t,
  type Lang,
  type ScamCheckResponse,
} from "@kakicare/shared";
import Link from "next/link";
import { useState } from "react";
import { SamplePicker, type SampleMessage } from "./SamplePicker";
import { SpeakOnMount } from "./SpeakOnMount";
import { VerdictBanner } from "./VerdictBanner";

type FlowState =
  | { phase: "paste" }
  | { phase: "submitting"; text: string }
  | { phase: "verdict"; text: string; res: ScamCheckResponse }
  | { phase: "error"; text: string };

/**
 * The Check Message state machine (Flow A senior side). §7 law: every state
 * shows at most 2 choices; the form unmounts the moment submission starts
 * (primary double-tap guard — the API's 3s dedupe is the backstop).
 */
export function CheckMessageFlow({
  lang,
  dialectVoiceEnabled,
  samples,
}: {
  lang: Lang;
  dialectVoiceEnabled: boolean;
  samples: SampleMessage[] | null;
}) {
  const [state, setState] = useState<FlowState>({ phase: "paste" });
  const [draft, setDraft] = useState("");

  async function submit(text: string) {
    setState({ phase: "submitting", text });
    try {
      const res = await fetch("/api/scam-check", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ text }),
        signal: AbortSignal.timeout(15_000),
      });
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const parsed = ScamCheckResponseSchema.parse(await res.json());
      setState({ phase: "verdict", text, res: parsed });
    } catch {
      setState({ phase: "error", text });
    }
  }

  const reset = () => {
    setDraft("");
    setState({ phase: "paste" });
  };

  if (state.phase === "paste") {
    return (
      <div className="flex h-full flex-col gap-4 p-5">
        <h1 className="text-senior-lg font-bold">
          {t(lang, "senior.check.heading")}
        </h1>
        <p className="text-senior-body text-ink/70">{t("en", "senior.check.heading")}</p>
        {samples ? <SamplePicker samples={samples} onPick={setDraft} /> : null}
        <textarea
          value={draft}
          onChange={(e) => setDraft(e.target.value)}
          aria-label={t("en", "senior.check.heading")}
          placeholder={`${t(lang, "senior.check.placeholder")}`}
          className="min-h-40 flex-1 rounded-2xl border-2 border-ink/15 bg-white p-4 text-senior-body"
        />
        <button
          type="button"
          disabled={draft.trim().length === 0}
          onClick={() => void submit(draft.trim())}
          className="min-h-touch w-full rounded-2xl bg-kaki text-senior-body font-bold text-white disabled:opacity-40"
        >
          {t(lang, "senior.check.submit")} · {t("en", "senior.check.submit")}
        </button>
        <Link
          href="/senior"
          className="min-h-touch flex items-center justify-center rounded-2xl border-2 border-ink/15 text-senior-body"
        >
          {t(lang, "senior.check.backHome")} · {t("en", "senior.check.backHome")}
        </Link>
      </div>
    );
  }

  if (state.phase === "submitting") {
    return (
      <div className="flex h-full flex-col items-center justify-center gap-6 p-5">
        <p className="text-senior-lg font-bold">
          {t(lang, "senior.loading")}
          <span className="motion-safe:animate-pulse"> ●</span>
          <span className="motion-safe:animate-pulse [animation-delay:200ms]"> ●</span>
          <span className="motion-safe:animate-pulse [animation-delay:400ms]"> ●</span>
        </p>
        <p className="text-senior-body text-ink/70">{t("en", "senior.loading")}</p>
        <blockquote className="max-h-48 w-full overflow-y-auto rounded-2xl bg-white p-4 text-senior-body text-ink/80">
          <p className="mb-1 text-base font-semibold text-ink/50">
            {t(lang, "senior.check.yourMessage")}
          </p>
          {state.text}
        </blockquote>
      </div>
    );
  }

  if (state.phase === "error") {
    return (
      <div className="flex h-full flex-col items-center justify-center gap-6 p-5">
        <p className="text-senior-lg font-bold">{t(lang, "senior.error.retry")}</p>
        <button
          type="button"
          onClick={() => void submit(state.text)}
          className="min-h-touch w-full rounded-2xl bg-kaki text-senior-body font-bold text-white"
        >
          {t(lang, "senior.check.tryAgain")} · {t("en", "senior.check.tryAgain")}
        </button>
        <Link
          href="/senior"
          className="min-h-touch flex w-full items-center justify-center rounded-2xl border-2 border-ink/15 text-senior-body"
        >
          {t(lang, "senior.check.backHome")} · {t("en", "senior.check.backHome")}
        </Link>
      </div>
    );
  }

  // verdict
  const { res } = state;
  const alertDone = res.actions.some(
    (a) => a.type === "alert_caregiver" && a.status === "done",
  );
  const confirmationKey =
    res.verdict.risk === "HIGH"
      ? alertDone
        ? "senior.check.blockedAndTold"
        : "senior.check.showFamily"
      : res.persisted
        ? "senior.check.noted"
        : "senior.check.showFamily";
  const confirmation = t(lang, confirmationKey).replace("{name}", res.caregiverName);
  const confirmationEn = t("en", confirmationKey).replace("{name}", res.caregiverName);

  return (
    <div className="flex h-full flex-col gap-4 overflow-y-auto p-5">
      <VerdictBanner
        risk={res.verdict.risk}
        lang={lang}
        dialectVoiceEnabled={dialectVoiceEnabled}
      />
      <SpeakOnMount
        text={`${t(lang, `verdict.${res.verdict.risk}`)} ${res.verdict.reasons.join(" ")}`}
        phraseId={res.phraseId}
      />
      <div className="space-y-3">
        {res.verdict.reasons.slice(0, 2).map((reason) => (
          <p
            key={reason}
            data-testid="verdict-reason"
            className="rounded-2xl bg-white p-4 text-senior-body"
          >
            {reason}
          </p>
        ))}
        {res.verdict.risk !== "HIGH" ? (
          <p className="text-senior-body text-ink/70">
            {t(lang, "verdict.whenInDoubt")}
          </p>
        ) : null}
      </div>
      <p className="rounded-2xl bg-safe/10 p-4 text-senior-body font-semibold text-safe">
        {confirmation}
        <span className="mt-1 block text-lg font-normal text-ink/60">{confirmationEn}</span>
      </p>
      <div className="mt-auto grid grid-cols-2 gap-3">
        <button
          type="button"
          onClick={reset}
          className="min-h-touch rounded-2xl bg-kaki text-senior-body font-bold text-white"
        >
          {t(lang, "senior.check.another")}
        </button>
        <Link
          href="/senior"
          className="min-h-touch flex items-center justify-center rounded-2xl border-2 border-ink/15 text-senior-body"
        >
          {t(lang, "senior.check.backHome")}
        </Link>
      </div>
    </div>
  );
}
