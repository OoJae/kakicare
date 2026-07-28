"use client";

import {
  AsrResponseSchema,
  CheckinPendingResponseSchema,
  CheckinResponseSchema,
  t,
  type Lang,
} from "@kakicare/shared";
import { usePathname } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { getVoicePlayer } from "@/lib/voice";
import { RecordButton } from "./RecordButton";

const POLL_MS = 30_000;
const SNOOZE_MS = 30 * 60_000;

/** Same allowlist as the dose reminder — never over the check flow. */
const ALLOWED_PATHS = new Set(["/senior", "/senior/medicine", "/senior/family"]);

type Phase = "greet" | "transcribing" | "thanks";

/**
 * Flow C morning check-in (guide §1.3): Kaki speaks first, senior replies by
 * voice. z-30 — below dose reminder (z-40) and call (z-50). Snooze is
 * client-only (skipping a chat is always allowed; nothing escalates).
 */
export function CheckinOverlay({ lang }: { lang: Lang }) {
  const [pending, setPending] = useState(false);
  const [phase, setPhase] = useState<Phase>("greet");
  const [micDenied, setMicDenied] = useState(false);
  const [replyFailed, setReplyFailed] = useState(false); // P2-7: never silently re-greet
  const snoozedUntilRef = useRef(0);
  const announcedRef = useRef(false);
  const pathname = usePathname();

  useEffect(() => {
    let cancelled = false;
    async function poll() {
      try {
        const res = await fetch("/api/checkin/pending", {
          signal: AbortSignal.timeout(POLL_MS - 1_000),
        });
        const parsed = CheckinPendingResponseSchema.parse(await res.json());
        if (cancelled || !parsed.db) return;
        setPending(parsed.pending);
      } catch {
        /* keep last state */
      }
    }
    void poll();
    const timer = setInterval(() => void poll(), POLL_MS);
    return () => {
      cancelled = true;
      clearInterval(timer);
    };
  }, []);

  const visible =
    pending &&
    phase !== "thanks" &&
    ALLOWED_PATHS.has(pathname) &&
    Date.now() >= snoozedUntilRef.current;

  useEffect(() => {
    if (visible && !announcedRef.current) {
      announcedRef.current = true;
      void getVoicePlayer().playSequence([
        { kind: "phrase", phraseId: "greeting_morning" },
        { kind: "tts", text: "今天好吗？", lang: "zh" },
      ]);
    }
    if (!visible) announcedRef.current = false;
     
  }, [visible]);

  async function handleReply(blob: Blob, mimeType: string) {
    setPhase("transcribing");
    setReplyFailed(false);
    try {
      const asrRes = await fetch(`/api/asr?lang=zh&hint=checkin`, {
        method: "POST",
        headers: { "content-type": mimeType },
        body: blob,
        signal: AbortSignal.timeout(10_000),
      });
      const asr = AsrResponseSchema.parse(await asrRes.json());
      if (!asr.ok || asr.transcript.trim().length === 0) {
        setPhase("greet");
        setReplyFailed(true);
        return;
      }
      const checkinRes = await fetch("/api/checkin", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ transcript: asr.transcript, lang: "zh" }),
        signal: AbortSignal.timeout(10_000),
      });
      const checkin = CheckinResponseSchema.parse(await checkinRes.json());
      void getVoicePlayer().playSequence([
        ...(checkin.phraseId ? [{ kind: "phrase" as const, phraseId: checkin.phraseId }] : []),
        { kind: "tts" as const, text: checkin.replyText, lang: "zh" as const },
      ]);
      setPhase("thanks");
      setPending(false);
      setTimeout(() => setPhase("greet"), 2_500);
    } catch {
      setPhase("greet");
      setReplyFailed(true);
    }
  }

  if (phase === "thanks") {
    return (
      <div className="fixed inset-0 z-30 flex items-center justify-center bg-safe/95 p-6">
        <p className="text-center text-senior-xl font-bold text-white">
          {t(lang, "senior.checkin.thanks")}
        </p>
      </div>
    );
  }

  if (!visible) return null;

  return (
    <div
      data-testid="checkin-overlay"
      className="fixed inset-0 z-30 flex flex-col items-center justify-center gap-6 bg-warm p-6"
    >
      <span className="text-7xl" aria-hidden>
        🌞
      </span>
      <h1 className="text-center text-senior-xl font-bold">
        {t(lang, "senior.checkin.greeting")}
        <span className="block text-senior-body font-normal text-ink/70">
          {t("en", "senior.checkin.greeting")}
        </span>
      </h1>
      {phase === "transcribing" ? (
        <p className="text-senior-lg font-bold">
          {t(lang, "senior.voice.transcribing")}
          <span className="motion-safe:animate-pulse"> ●</span>
          <span className="motion-safe:animate-pulse [animation-delay:200ms]"> ●</span>
        </p>
      ) : (
        <>
          <p className="text-senior-body text-ink/70">{t(lang, "senior.checkin.prompt")}</p>
          <div onPointerDownCapture={() => getVoicePlayer().warmup()}>
            <RecordButton
              lang={lang}
              size="lg"
              onRecorded={(blob, mime) => void handleReply(blob, mime)}
              onPermissionDenied={() => setMicDenied(true)}
            />
          </div>
          {micDenied ? (
            <p className="rounded-xl bg-caution p-3 text-senior-body text-caution-ink">
              {t(lang, "senior.voice.micDenied")}
            </p>
          ) : null}
          {replyFailed ? (
            <p aria-live="polite" className="text-senior-body text-danger">
              {t(lang, "senior.voice.didntCatch")}
            </p>
          ) : null}
          <button
            type="button"
            onClick={() => {
              snoozedUntilRef.current = Date.now() + SNOOZE_MS;
              setPending(false);
            }}
            className="min-h-touch rounded-2xl px-8 text-senior-body text-ink/60 underline"
          >
            {t(lang, "senior.reminder.later")}
          </button>
        </>
      )}
    </div>
  );
}
