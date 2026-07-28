"use client";

import { t, type CallStateDTO } from "@kakicare/shared";
import { useEffect, useState } from "react";
import { getCallClient } from "@/lib/call-client";
import { getVoicePlayer } from "@/lib/voice";
import { CallScreen } from "./CallScreen";

/**
 * Caregiver call dock (guide §7: "Call Ah Gong" lives ON the dashboard —
 * no navigation, the AlertFeed stays mounted behind the modal).
 */
export function CareCallDock({
  seniorName,
  caregiverName,
}: {
  seniorName: string;
  caregiverName: string;
}) {
  const client = getCallClient("caregiver");
  const [state, setState] = useState<CallStateDTO>(client.getState());

  useEffect(() => client.subscribe(setState), [client]);

  const startCall = () => {
    getVoicePlayer().warmup(); // unlock ring-back within the click gesture
    void client.start();
  };

  return (
    <>
      <button
        type="button"
        onClick={startCall}
        disabled={state.phase !== "idle"}
        className="rounded-lg bg-emerald-600 px-4 py-2 text-sm font-semibold text-white disabled:opacity-40"
      >
        📞 {t("en", "care.call.button")}
      </button>

      {state.phase === "ringing" ? (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 p-6">
          <div className="w-full max-w-sm rounded-2xl bg-white p-6 text-center shadow-xl">
            {state.youAre === "caller" ? (
              <>
                <p className="text-4xl" aria-hidden>
                  👴
                </p>
                <p className="mt-2 animate-pulse text-lg font-semibold">
                  {t("en", "care.call.calling").replace("{name}", seniorName)}
                </p>
                <button
                  type="button"
                  onClick={() => void client.end()}
                  className="mt-4 rounded-lg border border-slate-300 px-4 py-2 text-sm"
                >
                  Cancel
                </button>
              </>
            ) : (
              <>
                <p className="text-4xl" aria-hidden>
                  👴
                </p>
                <p className="mt-2 text-lg font-semibold">
                  {t("en", "care.call.incoming").replace("{name}", seniorName)}
                </p>
                <div className="mt-4 flex justify-center gap-3">
                  <button
                    type="button"
                    onClick={() => {
                      getVoicePlayer().warmup();
                      void client.answer();
                    }}
                    className="rounded-lg bg-emerald-600 px-5 py-2 font-semibold text-white"
                  >
                    {t("en", "care.call.answer")}
                  </button>
                  <button
                    type="button"
                    onClick={() => void client.decline()}
                    className="rounded-lg border border-slate-300 px-4 py-2 text-sm"
                  >
                    {t("en", "care.call.declined").split(" ")[0]}
                  </button>
                </div>
              </>
            )}
          </div>
        </div>
      ) : null}

      {state.phase === "active" ? (
        <div className="fixed inset-0 z-50 p-4 md:p-10">
          <CallScreen
            state={state}
            variant="care"
            lang="en"
            remoteName={seniorName}
            remoteEmoji="👴"
            onEnd={() => void client.end()}
          />
        </div>
      ) : null}

      {state.phase === "ended" ? (
        <div className="fixed bottom-4 right-4 z-50 rounded-lg bg-slate-800 px-4 py-2 text-sm text-white shadow-lg">
          {state.endReason === "missed"
            ? t("en", "care.call.noAnswer").replace("{name}", seniorName)
            : state.endReason === "declined"
              ? t("en", "care.call.declined").replace("{name}", seniorName)
              : `${t("en", "care.call.ended")}${state.durationSec != null ? ` · ${Math.floor(state.durationSec / 60)}:${String(state.durationSec % 60).padStart(2, "0")}` : ""}`}
        </div>
      ) : null}
      <span className="sr-only">{caregiverName}</span>
    </>
  );
}
