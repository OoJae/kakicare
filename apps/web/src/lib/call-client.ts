"use client";

import {
  CallActionResponseSchema,
  CallStateResponseSchema,
  type CallRole,
  type CallStateDTO,
} from "@kakicare/shared";

/**
 * Client-side call store (DECISIONS C3): one poller per page, 2-3s cadence
 * (reminder's 15s is far too slow for call pickup). Actions apply the
 * server-returned state optimistically — the actor's own UI updates on the
 * same tick; the other side sees it within one poll.
 */

const IDLE_DTO: CallStateDTO = {
  phase: "idle",
  callId: null,
  caller: null,
  youAre: null,
  answeredAt: null,
  endReason: null,
  durationSec: null,
  rtc: null,
};

export class CallClient {
  private state: CallStateDTO = IDLE_DTO;
  private listeners = new Set<(s: CallStateDTO) => void>();
  private timer: ReturnType<typeof setInterval> | null = null;

  constructor(
    private readonly role: CallRole,
    private readonly pollMs: number,
  ) {}

  getState(): CallStateDTO {
    return this.state;
  }

  private setState(state: CallStateDTO) {
    this.state = state;
    for (const cb of this.listeners) cb(state);
  }

  subscribe(cb: (s: CallStateDTO) => void): () => void {
    this.listeners.add(cb);
    if (this.listeners.size === 1) this.startPolling();
    return () => {
      this.listeners.delete(cb);
      if (this.listeners.size === 0 && this.timer) {
        clearInterval(this.timer);
        this.timer = null;
      }
    };
  }

  private startPolling() {
    void this.refreshNow();
    this.timer = setInterval(() => void this.refreshNow(), this.pollMs);
  }

  async refreshNow(): Promise<void> {
    try {
      const res = await fetch(`/api/call/state?role=${this.role}`, {
        signal: AbortSignal.timeout(this.pollMs),
      });
      const parsed = CallStateResponseSchema.parse(await res.json());
      this.setState(parsed.state);
    } catch {
      /* keep last good */
    }
  }

  private async action(
    path: "start" | "answer" | "end",
    declined = false,
  ): Promise<boolean> {
    try {
      const res = await fetch(`/api/call/${path}`, {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          role: this.role,
          ...(declined ? { reason: "declined" } : {}),
        }),
        signal: AbortSignal.timeout(5_000),
      });
      const parsed = CallActionResponseSchema.parse(await res.json());
      this.setState(parsed.state);
      return parsed.ok;
    } catch {
      return false;
    }
  }

  start = () => this.action("start");
  answer = () => this.action("answer");
  end = () => this.action("end");
  decline = () => this.action("end", true);
}

const clients: Partial<Record<CallRole, CallClient>> = {};

export function getCallClient(role: CallRole): CallClient {
  clients[role] ??= new CallClient(role, role === "caregiver" ? 2_000 : 3_000);
  return clients[role]!;
}
