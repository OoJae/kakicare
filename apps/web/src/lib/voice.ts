"use client";

import type { SpokenLang } from "@kakicare/shared";

/**
 * Unified voice player (DECISIONS V6) — used by the verdict screen AND the
 * reminder overlay. One reused <audio> element, sequential playback, item
 * N+1 preloaded while N plays (the local Hokkien clip masks TTS latency).
 *
 * warmup() MUST be called synchronously inside a tap handler: it plays the
 * muted element once, unlocking autoplay for the async chain that follows.
 * playSequence NEVER rejects — a blocked/failed item degrades to "shown, not
 * voiced" (§7 fallback) and the 🔊 replay affordance stays available.
 */

export type PlayableItem =
  | { kind: "phrase"; phraseId: string }
  | { kind: "tts"; text: string; lang: SpokenLang }
  | { kind: "src"; src: string }; // direct asset (e.g. /audio/ring.wav)

export type PlayerState = "idle" | "playing" | "blocked";

function itemSrc(item: PlayableItem): string {
  if (item.kind === "phrase") return `/api/phrase/${encodeURIComponent(item.phraseId)}`;
  if (item.kind === "src") return item.src;
  return `/api/tts?text=${encodeURIComponent(item.text)}&lang=${item.lang}`;
}

export interface VoicePlayer {
  warmup(): void;
  playSequence(items: PlayableItem[]): Promise<void>;
  stop(): void;
  getState(): PlayerState;
  subscribe(cb: (state: PlayerState) => void): () => void;
}

class HtmlVoicePlayer implements VoicePlayer {
  private audio: HTMLAudioElement | null = null;
  private state: PlayerState = "idle";
  private listeners = new Set<(s: PlayerState) => void>();
  private sequenceToken = 0;

  private element(): HTMLAudioElement {
    if (!this.audio) this.audio = new Audio();
    return this.audio;
  }

  private setState(state: PlayerState) {
    this.state = state;
    for (const cb of this.listeners) cb(state);
  }

  warmup(): void {
    try {
      const el = this.element();
      el.muted = true;
      // sync inside the user gesture — unlocks subsequent programmatic play
      void el.play().catch(() => {}).finally(() => {
        el.pause();
        el.muted = false;
      });
    } catch {
      /* non-fatal */
    }
  }

  async playSequence(items: PlayableItem[]): Promise<void> {
    const token = ++this.sequenceToken;
    const el = this.element();
    this.setState("playing");
    for (let i = 0; i < items.length; i++) {
      if (token !== this.sequenceToken) break; // superseded / stopped
      // preload next while this one plays
      if (items[i + 1]) {
        const pre = new Audio();
        pre.preload = "auto";
        pre.src = itemSrc(items[i + 1]!);
      }
      try {
        el.src = itemSrc(items[i]!);
        await el.play();
        await new Promise<void>((resolve) => {
          const done = () => {
            el.removeEventListener("ended", done);
            el.removeEventListener("error", done);
            resolve();
          };
          el.addEventListener("ended", done);
          el.addEventListener("error", done);
        });
      } catch (err) {
        if (err instanceof DOMException && err.name === "NotAllowedError") {
          this.setState("blocked");
          return;
        }
        // per-item failure (404 phrase, 502 tts) — skip, keep going
      }
    }
    if (token === this.sequenceToken) this.setState("idle");
  }

  stop(): void {
    this.sequenceToken++;
    this.audio?.pause();
    this.setState("idle");
  }

  getState(): PlayerState {
    return this.state;
  }

  subscribe(cb: (state: PlayerState) => void): () => void {
    this.listeners.add(cb);
    return () => this.listeners.delete(cb);
  }
}

let shared: VoicePlayer | undefined;

export function getVoicePlayer(): VoicePlayer {
  shared ??= new HtmlVoicePlayer();
  return shared;
}
