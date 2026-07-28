"use client";

import { t, type CallStateDTO, type Lang } from "@kakicare/shared";
import { useEffect, useRef, useState } from "react";
import { getCallClient } from "@/lib/call-client";
import { getVoicePlayer } from "@/lib/voice";
import { CallScreen } from "./CallScreen";

/**
 * Senior call overlay (Flow D, guide §7 screen 4). NO path allowlist
 * (DECISIONS C3): a call is human-initiated and urgent — someone is actively
 * waiting; real phones ring over everything. z-50 outranks the reminder
 * (z-40) and check-in (z-30) overlays.
 */
export function CallOverlaySenior({
  lang,
  caregiverName,
}: {
  lang: Lang;
  caregiverName: string;
}) {
  const client = getCallClient("senior");
  const [state, setState] = useState<CallStateDTO>(client.getState());
  // P2-6: a server restart mid-call jumps active→idle with no server-side
  // "ended" grace (the record evaporated) — render a local ended screen
  // briefly so the call never just vanishes on the senior.
  const [localEnded, setLocalEnded] = useState(false);
  const prevPhaseRef = useRef<CallStateDTO["phase"]>(state.phase);

  useEffect(() => client.subscribe(setState), [client]);

  useEffect(() => {
    const prev = prevPhaseRef.current;
    prevPhaseRef.current = state.phase;
    if ((prev === "active" || prev === "ringing") && state.phase === "idle") {
      setLocalEnded(true);
      const timer = setTimeout(() => setLocalEnded(false), 4_000);
      return () => clearTimeout(timer);
    }
    if (state.phase !== "idle") setLocalEnded(false);
    return undefined;
  }, [state.phase]);

  // ring on incoming (autoplay may block — visual takeover is primary)
  useEffect(() => {
    if (state.phase === "ringing" && state.youAre === "callee") {
      void getVoicePlayer().playSequence(
        Array.from({ length: 8 }, () => ({ kind: "src" as const, src: "/audio/ring.wav" })),
      );
      return () => getVoicePlayer().stop();
    }
    return undefined;
  }, [state.phase, state.youAre]);

  if (state.phase === "idle") {
    if (localEnded) {
      return (
        <div
          data-testid="call-overlay"
          className="fixed inset-0 z-50 flex items-center justify-center bg-warm p-6"
        >
          <p className="text-center text-senior-lg font-bold">
            {t(lang, "senior.call.ended")}
          </p>
        </div>
      );
    }
    return null;
  }

  if (state.phase === "ringing") {
    const incoming = state.youAre === "callee";
    return (
      <div
        data-testid="call-overlay"
        className="fixed inset-0 z-50 flex flex-col items-center justify-center gap-8 bg-warm p-6"
      >
        <span className="text-9xl" aria-hidden>
          👩
        </span>
        <h1 className="text-center text-senior-xl font-bold">
          {t(lang, incoming ? "senior.call.incoming" : "senior.call.calling").replace(
            "{name}",
            caregiverName,
          )}
          <span className="block text-senior-body font-normal text-ink/70">
            {t("en", incoming ? "senior.call.incoming" : "senior.call.calling").replace(
              "{name}",
              caregiverName,
            )}
          </span>
        </h1>
        {incoming ? (
          <>
            <button
              type="button"
              onClick={() => {
                getVoicePlayer().warmup();
                void client.answer();
              }}
              className="min-h-[7.5rem] w-full max-w-md rounded-3xl bg-safe text-senior-xl font-bold text-white active:scale-95 motion-safe:animate-pulse"
            >
              📞 {t(lang, "senior.call.tapToAnswer")}
              <span className="block text-senior-body font-normal">
                {t("en", "senior.call.tapToAnswer")}
              </span>
            </button>
            <button
              type="button"
              onClick={() => void client.decline()}
              className="min-h-touch rounded-2xl px-8 text-senior-body text-ink/60 underline"
            >
              {t(lang, "senior.call.decline")}
            </button>
          </>
        ) : (
          <button
            type="button"
            onClick={() => void client.end()}
            className="min-h-touch w-full max-w-md rounded-2xl border-2 border-ink/15 text-senior-body"
          >
            {t(lang, "senior.call.cancel")}
          </button>
        )}
      </div>
    );
  }

  if (state.phase === "active") {
    return (
      <div className="fixed inset-0 z-50">
        <CallScreen
          state={state}
          variant="senior"
          lang={lang}
          remoteName={caregiverName}
          remoteEmoji="👩"
          onEnd={() => void client.end()}
        />
      </div>
    );
  }

  // ended (6s server grace window)
  const endedKey =
    state.endReason === "missed" && state.youAre === "caller"
      ? "senior.call.noAnswer"
      : "senior.call.ended";
  return (
    <div
      data-testid="call-overlay"
      className="fixed inset-0 z-50 flex items-center justify-center bg-warm p-6"
    >
      <p className="text-center text-senior-lg font-bold">
        {t(lang, endedKey).replace("{name}", caregiverName)}
      </p>
    </div>
  );
}
