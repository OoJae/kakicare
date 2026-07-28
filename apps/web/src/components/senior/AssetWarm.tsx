"use client";

import { useEffect } from "react";

/**
 * Primes the browser HTTP cache for first-hit audio (Phase 4 latency):
 * the ring and the HIGH-verdict Hokkien clip must play instantly the first
 * time they're needed on stage. fetch > <link rel=preload as=audio> (audio
 * preload hints are inconsistently honored).
 */
export function AssetWarm() {
  useEffect(() => {
    for (const url of ["/audio/ring.wav", "/api/phrase/warn_gov_imp"]) {
      void fetch(url).catch(() => {});
    }
  }, []);
  return null;
}
