"use client";

import {
  AsrResponseSchema,
  ScamCheckResponseSchema,
  t,
  type Lang,
  type ScamCheckResponse,
  type SourceChannel,
} from "@kakicare/shared";
import Link from "next/link";
import { useState } from "react";
import { getVoicePlayer } from "@/lib/voice";
import { RecordButton } from "./RecordButton";
import { SamplePicker, type SampleMessage } from "./SamplePicker";
import { SpeakOnMount } from "./SpeakOnMount";
import { VerdictBanner } from "./VerdictBanner";

type FlowState =
  | { phase: "paste" }
  | { phase: "transcribing" }
  | { phase: "confirm"; transcript: string }
  | { phase: "voiceError" }
  | { phase: "submitting"; text: string }
  | { phase: "verdict"; text: string; res: ScamCheckResponse }
  | { phase: "error"; text: string };

/**
 * The Check Message state machine (Flow A senior side), now with the voice
 * loop (§6.1): hold-to-talk → transcript read-back → confirm tap (the user
 * gesture that unlocks verdict audio) → the same scam-check path as paste.
 * Every DECISION screen keeps ≤2 choices (§7); the input screen carries the
 * guide's own paste+mic spec.
 */
export function CheckMessageFlow({
  lang,
  dialectVoiceEnabled,
  samples,
  voiceEmphasis = false,
}: {
  lang: Lang;
  dialectVoiceEnabled: boolean;
  samples: SampleMessage[] | null;
  voiceEmphasis?: boolean;
}) {
  const [state, setState] = useState<FlowState>({ phase: "paste" });
  const [draft, setDraft] = useState("");
  const [micDenied, setMicDenied] = useState(false);

  async function submit(text: string, channel: SourceChannel = "paste") {
    setState({ phase: "submitting", text });
    try {
      const res = await fetch("/api/scam-check", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ text, channel }),
        signal: AbortSignal.timeout(15_000),
      });
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const parsed = ScamCheckResponseSchema.parse(await res.json());
      setState({ phase: "verdict", text, res: parsed });
    } catch {
      setState({ phase: "error", text });
    }
  }

  async function transcribe(blob: Blob, mimeType: string) {
    setState({ phase: "transcribing" });
    try {
      const asrLang = lang === "en" ? "en" : "zh";
      const res = await fetch(`/api/asr?lang=${asrLang}`, {
        method: "POST",
        headers: { "content-type": mimeType },
        body: blob,
        signal: AbortSignal.timeout(10_000),
      });
      const parsed = AsrResponseSchema.parse(await res.json());
      if (parsed.ok && parsed.transcript.trim().length > 0) {
        setState({ phase: "confirm", transcript: parsed.transcript });
      } else {
        setState({ phase: "voiceError" });
      }
    } catch {
      setState({ phase: "voiceError" });
    }
  }

  const reset = () => {
    setDraft("");
    setState({ phase: "paste" });
  };

  if (state.phase === "paste") {
    return (
      <div className="flex h-full flex-col gap-3 overflow-y-auto p-5">
        <h1 className="text-senior-lg font-bold">{t(lang, "senior.check.heading")}</h1>
        <p className="text-lg text-ink/70">{t("en", "senior.check.heading")}</p>
        <div className={voiceEmphasis ? "py-3" : ""}>
          <RecordButton
            lang={lang}
            size={voiceEmphasis ? "xl" : "lg"}
            onRecorded={(blob, mime) => void transcribe(blob, mime)}
            onPermissionDenied={() => setMicDenied(true)}
          />
        </div>
        {micDenied ? (
          <p className="rounded-xl bg-caution p-3 text-senior-body text-caution-ink">
            {t(lang, "senior.voice.micDenied")}
          </p>
        ) : null}
        {samples ? <SamplePicker samples={samples} onPick={setDraft} /> : null}
        <textarea
          value={draft}
          onChange={(e) => setDraft(e.target.value)}
          maxLength={2000} // P0-1: schema cap — a longer paste must never 400-loop
          aria-label={t("en", "senior.check.heading")}
          placeholder={t(lang, "senior.check.placeholder")}
          className="min-h-32 flex-1 rounded-2xl border-2 border-ink/15 bg-white p-4 text-senior-body"
        />
        <button
          type="button"
          disabled={draft.trim().length === 0}
          onClick={() => {
            getVoicePlayer().warmup();
            void submit(draft.trim().slice(0, 2000));
          }}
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

  if (state.phase === "transcribing" || state.phase === "submitting") {
    const loadingKey =
      state.phase === "transcribing" ? "senior.voice.transcribing" : "senior.loading";
    return (
      <div className="flex h-full flex-col items-center justify-center gap-6 p-5">
        <p className="text-senior-lg font-bold">
          {t(lang, loadingKey)}
          <span className="motion-safe:animate-pulse"> ●</span>
          <span className="motion-safe:animate-pulse [animation-delay:200ms]"> ●</span>
          <span className="motion-safe:animate-pulse [animation-delay:400ms]"> ●</span>
        </p>
        <p className="text-senior-body text-ink/70">{t("en", loadingKey)}</p>
        {state.phase === "submitting" ? (
          <blockquote className="max-h-48 w-full overflow-y-auto rounded-2xl bg-white p-4 text-senior-body text-ink/80">
            <p className="mb-1 text-lg font-semibold text-ink/60">
              {t(lang, "senior.check.yourMessage")}
            </p>
            {state.text}
          </blockquote>
        ) : null}
      </div>
    );
  }

  if (state.phase === "confirm") {
    return (
      <div className="flex h-full flex-col gap-4 p-5">
        <h1 className="text-senior-lg font-bold">{t(lang, "senior.voice.heard")}</h1>
        <blockquote
          data-testid="voice-transcript"
          className="flex-1 overflow-y-auto rounded-2xl bg-white p-4 text-senior-body"
        >
          {state.transcript}
        </blockquote>
        <button
          type="button"
          onClick={() => {
            // the fresh user gesture that unlocks verdict audio (DECISIONS V2)
            getVoicePlayer().warmup();
            void submit(state.transcript, "voice");
          }}
          className="min-h-touch w-full rounded-2xl bg-kaki text-senior-body font-bold text-white"
        >
          {t(lang, "senior.voice.confirmCheck")}
        </button>
        <button
          type="button"
          onClick={reset}
          className="min-h-touch w-full rounded-2xl border-2 border-ink/15 text-senior-body"
        >
          {t(lang, "senior.voice.recordAgain")}
        </button>
      </div>
    );
  }

  if (state.phase === "voiceError") {
    return (
      <div className="flex h-full flex-col items-center justify-center gap-6 p-5">
        <p className="text-senior-lg font-bold">{t(lang, "senior.voice.didntCatch")}</p>
        <button
          type="button"
          onClick={reset}
          className="min-h-touch w-full rounded-2xl bg-kaki text-senior-body font-bold text-white"
        >
          {t(lang, "senior.voice.recordAgain")}
        </button>
        <Link
          href="/senior"
          className="min-h-touch flex w-full items-center justify-center rounded-2xl border-2 border-ink/15 text-senior-body"
        >
          {t(lang, "senior.check.backHome")}
        </Link>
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
  const spokenText = `${t(lang, `verdict.${res.verdict.risk}`)} ${res.verdict.reasons.join(" ")}`;

  return (
    <div className="flex h-full flex-col gap-4 overflow-y-auto p-5">
      <VerdictBanner
        risk={res.verdict.risk}
        lang={lang}
        dialectVoiceEnabled={dialectVoiceEnabled}
      />
      <SpeakOnMount
        text={spokenText}
        lang={lang}
        phraseId={res.phraseId}
        dialectVoiceEnabled={dialectVoiceEnabled}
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
          <p className="text-senior-body text-ink/70">{t(lang, "verdict.whenInDoubt")}</p>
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
