"use client";

import { t, type CallStateDTO, type Lang } from "@kakicare/shared";
import { useEffect, useRef, useState } from "react";

/**
 * The active-call screen — HONESTLY simulated on the mock provider
 * (DECISIONS C4): big remote panel is the other party's avatar + a truthful
 * note; small self-view is the device's real camera (video only — no media
 * transport exists, so capturing mic would be theater); the amber SIMULATED
 * badge is always visible on mock and asserted by e2e. When RTC_PROVIDER=trtc
 * later, a TrtcCallVideo component slots into the remote panel — signaling,
 * overlay, and routes stay untouched.
 */
export function CallScreen({
  state,
  variant,
  lang,
  remoteName,
  remoteEmoji,
  onEnd,
}: {
  state: CallStateDTO;
  variant: "senior" | "care";
  lang: Lang;
  remoteName: string;
  remoteEmoji: string;
  onEnd: () => void;
}) {
  const senior = variant === "senior";
  return (
    <div
      data-testid="call-screen"
      className="flex h-full w-full flex-col gap-3 bg-slate-900 p-4 text-white"
    >
      <div className="relative flex flex-1 flex-col items-center justify-center rounded-2xl bg-slate-800">
        <span className="text-8xl" aria-hidden>
          {remoteEmoji}
        </span>
        <p className={senior ? "text-senior-lg font-bold" : "text-xl font-semibold"}>
          {remoteName}
        </p>
        <p
          className={`mt-1 max-w-xs text-center text-slate-400 ${senior ? "text-lg" : "text-sm"}`}
        >
          {t(lang, "call.connectingNote")}
        </p>
        <CallTimer answeredAt={state.answeredAt} senior={senior} />
        <SelfView lang={lang} />
      </div>
      {state.rtc?.provider === "mock" ? (
        <p
          data-testid="simulated-badge"
          data-a11y-exempt
          className="rounded-md bg-amber-400 px-2 py-1 text-center font-mono text-xs font-semibold text-amber-950"
        >
          {t(lang, "call.simulatedBadge")}
        </p>
      ) : null}
      <button
        type="button"
        onClick={onEnd}
        className={`w-full rounded-2xl bg-danger font-bold text-white ${
          senior ? "min-h-touch text-senior-body" : "py-3 text-base"
        }`}
      >
        📵 {t(lang, senior ? "senior.call.hangUp" : "care.call.end")}
      </button>
    </div>
  );
}

function CallTimer({ answeredAt, senior }: { answeredAt: string | null; senior: boolean }) {
  const [, tick] = useState(0);
  useEffect(() => {
    const timer = setInterval(() => tick((n) => n + 1), 1000);
    return () => clearInterval(timer);
  }, []);
  if (!answeredAt) return null;
  const sec = Math.max(0, Math.floor((Date.now() - new Date(answeredAt).getTime()) / 1000));
  const label = `${Math.floor(sec / 60)}:${String(sec % 60).padStart(2, "0")}`;
  return (
    <p className={`mt-2 tabular-nums text-slate-300 ${senior ? "text-senior-body" : "text-sm"}`}>
      {label}
    </p>
  );
}

function SelfView({ lang }: { lang: Lang }) {
  const videoRef = useRef<HTMLVideoElement>(null);
  const [denied, setDenied] = useState(false);

  useEffect(() => {
    let stream: MediaStream | null = null;
    let cancelled = false;
    (async () => {
      try {
        stream = await navigator.mediaDevices.getUserMedia({ video: true, audio: false });
        if (cancelled) {
          stream.getTracks().forEach((track) => track.stop());
          return;
        }
        if (videoRef.current) {
          videoRef.current.srcObject = stream;
          await videoRef.current.play().catch(() => {});
        }
      } catch {
        setDenied(true);
      }
    })();
    return () => {
      cancelled = true;
      stream?.getTracks().forEach((track) => track.stop());
    };
  }, []);

  return (
    <div
      data-testid="self-view"
      className="absolute bottom-3 right-3 h-28 w-20 overflow-hidden rounded-xl border-2 border-slate-600 bg-slate-700"
    >
      {denied ? (
        <p className="p-1 text-center text-[10px] text-slate-300">
          {t(lang, "senior.call.cameraOff")}
        </p>
      ) : (
         
        <video ref={videoRef} muted playsInline className="h-full w-full object-cover" />
      )}
    </div>
  );
}
