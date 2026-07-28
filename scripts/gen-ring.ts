/**
 * Generates public/audio/ring.wav — a classic dual-burst ring tone
 * (440+480Hz, 2×0.4s bursts, then silence), dep-free via raw PCM + WAV
 * header. Committed for provenance; run once: pnpm tsx scripts/gen-ring.ts
 */
import { mkdirSync, writeFileSync } from "node:fs";
import { join } from "node:path";

const SR = 8000;
const DURATION_S = 3;
const samples = SR * DURATION_S;
const dataSize = samples * 2;

const buf = Buffer.alloc(44 + dataSize);
buf.write("RIFF", 0);
buf.writeUInt32LE(36 + dataSize, 4);
buf.write("WAVE", 8);
buf.write("fmt ", 12);
buf.writeUInt32LE(16, 16);
buf.writeUInt16LE(1, 20);
buf.writeUInt16LE(1, 22);
buf.writeUInt32LE(SR, 24);
buf.writeUInt32LE(SR * 2, 28);
buf.writeUInt16LE(2, 32);
buf.writeUInt16LE(16, 34);
buf.write("data", 36);
buf.writeUInt32LE(dataSize, 40);

for (let i = 0; i < samples; i++) {
  const tSec = i / SR;
  // two 0.4s bursts at 0.0s and 0.6s, rest silence
  const inBurst =
    (tSec >= 0 && tSec < 0.4) || (tSec >= 0.6 && tSec < 1.0);
  let value = 0;
  if (inBurst) {
    const envelope = Math.min(1, Math.min(tSec % 0.6, 0.4 - (tSec % 0.6 > 0.4 ? 0 : Math.max(0, (tSec % 0.6) - 0.35))) * 40);
    value =
      0.3 *
      Math.min(1, envelope) *
      (Math.sin(2 * Math.PI * 440 * tSec) + Math.sin(2 * Math.PI * 480 * tSec)) *
      0.5;
  }
  buf.writeInt16LE(Math.round(value * 32767), 44 + i * 2);
}

const out = join("apps", "web", "public", "audio");
mkdirSync(out, { recursive: true });
writeFileSync(join(out, "ring.wav"), buf);
console.log(`wrote ${join(out, "ring.wav")} (${buf.length} bytes)`);
