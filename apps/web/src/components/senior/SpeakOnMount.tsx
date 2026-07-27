"use client";

import { t, type Lang } from "@kakicare/shared";
import { useEffect, useRef, useState } from "react";
import { getVoicePlayer, type PlayableItem, type PlayerState } from "@/lib/voice";

/**
 * Voice mirror for §7 "every action voiced + shown": plays the Hokkien
 * phrase-bank clip first (fixed warning frame, guide §6.3), then TTS of the
 * dynamic text. Autoplay-blocked → the 🔊 button pulses as the invite
 * (playback is non-fatal; the screen already shows everything).
 */
export function SpeakOnMount({
  text,
  lang,
  phraseId,
  dialectVoiceEnabled = false,
}: {
  text: string;
  lang: Lang;
  phraseId?: string;
  dialectVoiceEnabled?: boolean;
}) {
  const [playerState, setPlayerState] = useState<PlayerState>("idle");
  const startedRef = useRef(false);

  const items: PlayableItem[] = [];
  if (phraseId && dialectVoiceEnabled) items.push({ kind: "phrase", phraseId });
  items.push({ kind: "tts", text, lang: lang === "en" ? "en" : "zh" });

  useEffect(() => {
    const player = getVoicePlayer();
    const unsubscribe = player.subscribe(setPlayerState);
    if (!startedRef.current) {
      startedRef.current = true; // strict-mode double-mount guard
      void player.playSequence(items);
    }
    return () => {
      unsubscribe();
      player.stop();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  return (
    <div className="flex items-center justify-center">
      <p aria-live="assertive" className="sr-only" data-phrase-id={phraseId}>
        {text}
      </p>
      <button
        type="button"
        data-testid="speak-replay"
        onClick={() => void getVoicePlayer().playSequence(items)}
        className={`flex min-h-touch min-w-touch items-center gap-2 rounded-full bg-white/80 px-5 text-senior-body font-semibold shadow-sm ${
          playerState === "blocked" ? "motion-safe:animate-pulse ring-2 ring-kaki" : ""
        }`}
      >
        🔊 {playerState === "playing" ? "…" : t(lang, "senior.voice.tapToHear")}
      </button>
    </div>
  );
}
