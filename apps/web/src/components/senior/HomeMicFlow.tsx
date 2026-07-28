"use client";

import {
  AsrResponseSchema,
  OrchestrateResponseSchema,
  t,
  type Lang,
  type OrchestrateResponse,
} from "@kakicare/shared";
import Link from "next/link";
import { useState } from "react";
import { getCallClient } from "@/lib/call-client";
import { getVoicePlayer } from "@/lib/voice";
import { RecordButton } from "./RecordButton";
import { SpeakOnMount } from "./SpeakOnMount";
import { VerdictBanner } from "./VerdictBanner";

type FlowState =
  | { phase: "idle" }
  | { phase: "transcribing" }
  | { phase: "thinking"; transcript: string }
  | { phase: "result"; transcript: string; res: OrchestrateResponse }
  | { phase: "error" };

/**
 * The free-form home mic (guide §1.3: "or says 'Kaki, check this'") —
 * one hold routes through the Orchestrator to the right specialist
 * (DECISIONS O3). Transcript is always displayed on the result sheet.
 */
export function HomeMicFlow({
  lang,
  dialectVoiceEnabled,
}: {
  lang: Lang;
  dialectVoiceEnabled: boolean;
}) {
  const [state, setState] = useState<FlowState>({ phase: "idle" });
  const [micDenied, setMicDenied] = useState(false);

  async function handleRecording(blob: Blob, mimeType: string) {
    setState({ phase: "transcribing" });
    try {
      const asrLang = lang === "en" ? "en" : "zh";
      const asrRes = await fetch(`/api/asr?lang=${asrLang}`, {
        method: "POST",
        headers: { "content-type": mimeType },
        body: blob,
        signal: AbortSignal.timeout(10_000),
      });
      const asr = AsrResponseSchema.parse(await asrRes.json());
      if (!asr.ok || asr.transcript.trim().length === 0) {
        setState({ phase: "error" });
        return;
      }
      setState({ phase: "thinking", transcript: asr.transcript });
      const orchRes = await fetch("/api/orchestrate", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ transcript: asr.transcript, lang: asrLang }),
        signal: AbortSignal.timeout(15_000),
      });
      const res = OrchestrateResponseSchema.parse(await orchRes.json());
      setState({ phase: "result", transcript: asr.transcript, res });
    } catch {
      setState({ phase: "error" });
    }
  }

  const dismiss = () => setState({ phase: "idle" });

  return (
    <div className="flex flex-col items-center gap-3">
      {/* warmup wrapper: the pointerdown that starts recording also unlocks audio */}
      <div onPointerDownCapture={() => getVoicePlayer().warmup()}>
        <RecordButton
          lang={lang}
          size="xl"
          onRecorded={(blob, mime) => void handleRecording(blob, mime)}
          onPermissionDenied={() => setMicDenied(true)}
        />
      </div>
      {micDenied ? (
        <Link
          href="/senior/check"
          className="min-h-touch flex items-center rounded-xl bg-caution p-3 text-center text-senior-body text-caution-ink"
        >
          {t(lang, "senior.voice.micDenied")}
        </Link>
      ) : null}

      {state.phase !== "idle" ? (
        <div className="fixed inset-x-0 bottom-0 z-20 max-h-[85dvh] overflow-y-auto rounded-t-3xl border-t-2 border-ink/10 bg-warm p-5 shadow-2xl">
          {state.phase === "transcribing" || state.phase === "thinking" ? (
            <p className="py-6 text-center text-senior-lg font-bold">
              {t(lang, state.phase === "transcribing" ? "senior.voice.transcribing" : "senior.loading")}
              <span className="motion-safe:animate-pulse"> ●</span>
              <span className="motion-safe:animate-pulse [animation-delay:200ms]"> ●</span>
              <span className="motion-safe:animate-pulse [animation-delay:400ms]"> ●</span>
            </p>
          ) : null}

          {state.phase === "error" ? (
            <div className="flex flex-col gap-4 py-4">
              <p className="text-center text-senior-lg font-bold">
                {t(lang, "senior.voice.didntCatch")}
              </p>
              <button
                type="button"
                onClick={dismiss}
                className="min-h-touch w-full rounded-2xl bg-kaki text-senior-body font-bold text-white"
              >
                {t(lang, "senior.home.okay")}
              </button>
            </div>
          ) : null}

          {state.phase === "result" ? (
            <div className="flex flex-col gap-4" data-testid="orchestrate-result">
              <p className="text-lg text-ink/60">
                {t(lang, "senior.voice.heard")}{" "}
                <span className="text-ink/70">{state.transcript}</span>
              </p>
              {state.res.verdict ? (
                <VerdictBanner
                  risk={state.res.verdict.risk}
                  lang={lang}
                  dialectVoiceEnabled={dialectVoiceEnabled}
                />
              ) : (
                <p className="rounded-2xl bg-white p-4 text-senior-body font-semibold">
                  {state.res.replyText}
                </p>
              )}
              {state.res.verdict && state.res.persisted ? (
                <p className="rounded-2xl bg-safe/10 p-3 text-senior-body font-semibold text-safe">
                  {t(lang, "senior.check.blockedAndTold").replace(
                    "{name}",
                    state.res.caregiverName,
                  )}
                </p>
              ) : null}
              <SpeakOnMount
                text={state.res.replyText}
                lang={lang}
                phraseId={state.res.phraseId}
                dialectVoiceEnabled={dialectVoiceEnabled}
              />
              <div className="grid grid-cols-2 gap-3">
                {state.res.actions.some((a) => a.type === "suggest_call") ? (
                  <button
                    type="button"
                    onClick={() => {
                      dismiss();
                      void getCallClient("senior").start();
                    }}
                    className="min-h-touch rounded-2xl bg-safe text-senior-body font-bold text-white"
                  >
                    {t(lang, "senior.home.callFamily").replace(
                      "{name}",
                      state.res.caregiverName,
                    )}
                  </button>
                ) : null}
                <button
                  type="button"
                  onClick={dismiss}
                  className="min-h-touch rounded-2xl border-2 border-ink/15 bg-white text-senior-body"
                >
                  {t(lang, "senior.home.okay")}
                </button>
              </div>
            </div>
          ) : null}
        </div>
      ) : null}
    </div>
  );
}
