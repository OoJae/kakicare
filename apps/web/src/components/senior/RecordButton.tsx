"use client";

import { t, type Lang } from "@kakicare/shared";
import { useEffect, useRef, useState } from "react";

/**
 * Push-to-talk capture (guide §6.1): hold to record, ≤15s hard cap,
 * live level bars via AnalyserNode (no deps), every stop path releases the
 * mic track (OS indicator off = senior trust). Pure capture — no fetch —
 * so Phase 3 check-ins can reuse it.
 */

const MAX_MS = 15_000;
const MIN_HOLD_MS = 500; // accidental-tap guard on the user's HOLD (DECISIONS V9)
const MIN_AUDIO_MS = 250; // near-empty-audio guard (permission prompt ate the hold, P1-4)
const COUNTDOWN_FROM_S = 10;

type CaptureState = "idle" | "recording" | "finalizing" | "blocked";

function pickMimeType(): string | undefined {
  if (typeof MediaRecorder === "undefined") return undefined;
  for (const mime of ["audio/webm;codecs=opus", "audio/mp4"]) {
    if (MediaRecorder.isTypeSupported(mime)) return mime;
  }
  return undefined;
}

export function RecordButton({
  lang,
  size = "lg",
  disabled = false,
  onRecorded,
  onPermissionDenied,
}: {
  lang: Lang;
  size?: "lg" | "xl";
  disabled?: boolean;
  onRecorded: (blob: Blob, mimeType: string) => void;
  onPermissionDenied: () => void;
}) {
  const [state, setState] = useState<CaptureState>("idle");
  const [elapsedS, setElapsedS] = useState(0);
  const [hint, setHint] = useState(false);

  const recorderRef = useRef<MediaRecorder | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const audioCtxRef = useRef<AudioContext | null>(null);
  const rafRef = useRef(0);
  /** Hold measured from POINTERDOWN — getUserMedia latency must not eat the hold. */
  const pressStartRef = useRef(0);
  /** P1-4: actual RECORDING start — a hold spent on the permission prompt must not count. */
  const recordingStartRef = useRef(0);
  const pressedRef = useRef(false);
  const capTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const tickTimerRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const barRefs = useRef<(HTMLSpanElement | null)[]>([]);

  useEffect(() => () => teardown(), []);

  function teardown() {
    cancelAnimationFrame(rafRef.current);
    if (capTimerRef.current) clearTimeout(capTimerRef.current);
    if (tickTimerRef.current) clearInterval(tickTimerRef.current);
    void audioCtxRef.current?.close().catch(() => {});
    audioCtxRef.current = null;
    streamRef.current?.getTracks().forEach((track) => track.stop());
    streamRef.current = null;
  }

  async function start() {
    if (disabled || state !== "idle") return;
    if (typeof navigator === "undefined" || !navigator.mediaDevices?.getUserMedia) {
      setState("blocked");
      onPermissionDenied();
      return;
    }
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      streamRef.current = stream;
      const mimeType = pickMimeType();
      const recorder = mimeType
        ? new MediaRecorder(stream, { mimeType })
        : new MediaRecorder(stream);
      recorderRef.current = recorder;
      const chunks: BlobPart[] = [];
      recorder.ondataavailable = (e) => {
        if (e.data.size > 0) chunks.push(e.data);
      };
      recorder.onstop = () => {
        // Two guards (V9 + P1-4): the HOLD must be intentional (≥500ms from
        // pointerdown) AND the actual RECORDING must not be near-empty (the
        // permission prompt can eat the hold; slow setup must NOT discard a
        // genuine hold whose audio is merely short).
        const heldMs = Date.now() - pressStartRef.current;
        const recordedMs = Date.now() - recordingStartRef.current;
        const mime = recorder.mimeType || mimeType || "audio/webm";
        teardown();
        setState("idle");
        setElapsedS(0);
        if (heldMs < MIN_HOLD_MS || recordedMs < MIN_AUDIO_MS) {
          setHint(true);
          setTimeout(() => setHint(false), 2500);
          return;
        }
        onRecorded(new Blob(chunks, { type: mime }), mime);
      };

      // level bars
      const audioCtx = new AudioContext();
      audioCtxRef.current = audioCtx;
      const source = audioCtx.createMediaStreamSource(stream);
      const analyser = audioCtx.createAnalyser();
      analyser.fftSize = 256;
      source.connect(analyser);
      const data = new Uint8Array(analyser.frequencyBinCount);
      const loop = () => {
        analyser.getByteTimeDomainData(data);
        let sum = 0;
        for (const v of data) sum += (v - 128) ** 2;
        const rms = Math.sqrt(sum / data.length) / 128;
        barRefs.current.forEach((bar, i) => {
          if (bar) {
            const scale = Math.max(0.15, Math.min(1, rms * (2 + (i % 3))));
            bar.style.transform = `scaleY(${scale})`;
          }
        });
        rafRef.current = requestAnimationFrame(loop);
      };
      rafRef.current = requestAnimationFrame(loop);

      setElapsedS(0);
      tickTimerRef.current = setInterval(
        () => setElapsedS(Math.floor((Date.now() - pressStartRef.current) / 1000)),
        500,
      );
      capTimerRef.current = setTimeout(() => stop(), MAX_MS);
      recordingStartRef.current = Date.now();
      recorder.start();
      setState("recording");
      // released while getUserMedia was still resolving → finish immediately
      if (!pressedRef.current) stop();
    } catch (err) {
      console.warn("[record] getUserMedia failed", err);
      teardown();
      setState("blocked");
      onPermissionDenied();
    }
  }

  function stop() {
    const recorder = recorderRef.current;
    if (recorder && recorder.state === "recording") {
      setState("finalizing");
      recorder.stop();
    }
  }

  const remaining = Math.max(0, Math.ceil(MAX_MS / 1000) - elapsedS);
  const showCountdown = state === "recording" && elapsedS >= COUNTDOWN_FROM_S;
  const diameter = size === "xl" ? "h-44 w-44 text-7xl" : "h-28 w-28 text-5xl";

  return (
    <div className="flex flex-col items-center gap-2 select-none">
      <button
        type="button"
        disabled={disabled || state === "blocked" || state === "finalizing"}
        aria-label={t("en", "senior.voice.holdToTalk")}
        onPointerDown={(e) => {
          e.currentTarget.setPointerCapture(e.pointerId);
          pressedRef.current = true;
          pressStartRef.current = Date.now();
          void start();
        }}
        onPointerUp={() => {
          pressedRef.current = false;
          stop();
        }}
        onPointerCancel={() => {
          pressedRef.current = false;
          stop();
        }}
        onKeyDown={(e) => {
          if ((e.key === " " || e.key === "Enter") && !e.repeat) {
            pressedRef.current = true;
            pressStartRef.current = Date.now();
            void start();
          }
        }}
        onKeyUp={(e) => {
          if (e.key === " " || e.key === "Enter") {
            pressedRef.current = false;
            stop();
          }
        }}
        className={`flex ${diameter} min-h-touch min-w-touch items-center justify-center rounded-full text-white shadow-lg transition-transform [touch-action:none] ${
          state === "recording" ? "scale-110 bg-danger" : "bg-kaki active:scale-95"
        } disabled:opacity-40`}
      >
        🎤
      </button>
      {state === "recording" ? (
        <div className="flex h-8 items-end gap-1" aria-hidden>
          {[0, 1, 2, 3, 4].map((i) => (
            <span
              key={i}
              ref={(el) => {
                barRefs.current[i] = el;
              }}
              className="h-8 w-2 origin-bottom rounded bg-danger transition-transform"
            />
          ))}
        </div>
      ) : null}
      <p className="text-senior-body font-medium" aria-live="polite">
        {state === "recording"
          ? `${t(lang, "senior.voice.recording")}${showCountdown ? ` ${remaining}s` : ""}`
          : hint
            ? t(lang, "senior.voice.holdHint")
            : `${t(lang, "senior.voice.holdToTalk")} · ${t("en", "senior.voice.holdToTalk")}`}
      </p>
    </div>
  );
}
