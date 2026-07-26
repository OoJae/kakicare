import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import {
  PhraseManifestSchema,
  type PhraseEntry,
  type PhraseManifest,
} from "@kakicare/shared";

/**
 * The Hokkien phrase bank is NEVER provider-switched — it is always real,
 * local audio (guide §6.3). Manifest (source of truth) lives in
 * data/audio/hokkien/manifest.json; the audio files themselves are served
 * from apps/web/public/audio/hokkien/.
 */
export interface PhraseBank {
  get(phraseId: string): PhraseEntry | undefined;
  /** Public URL for client <audio> playback. */
  url(phraseId: string): string;
  list(): PhraseEntry[];
}

const MANIFEST_REL = join("data", "audio", "hokkien", "manifest.json");
const PUBLIC_AUDIO_BASE = "/audio/hokkien";

/** Walk up from cwd until the repo's manifest is found (cwd differs between web/worker/scripts). */
function findManifestPath(): string {
  let dir = process.cwd();
  for (let i = 0; i < 6; i++) {
    const candidate = join(dir, MANIFEST_REL);
    try {
      readFileSync(candidate);
      return candidate;
    } catch {
      const parent = dirname(dir);
      if (parent === dir) break;
      dir = parent;
    }
  }
  throw new Error(
    `Phrase-bank manifest not found (looked for ${MANIFEST_REL} upward from ${process.cwd()})`,
  );
}

let cached: PhraseBank | undefined;

export function loadPhraseBank(manifestPath?: string): PhraseBank {
  if (cached && !manifestPath) return cached;
  const path = manifestPath ?? findManifestPath();
  const manifest: PhraseManifest = PhraseManifestSchema.parse(
    JSON.parse(readFileSync(path, "utf-8")),
  );
  const byId = new Map(manifest.phrases.map((p) => [p.id, p]));
  const bank: PhraseBank = {
    get: (phraseId) => byId.get(phraseId),
    url: (phraseId) => {
      const entry = byId.get(phraseId);
      if (!entry) throw new Error(`Unknown phrase id: ${phraseId}`);
      return `${PUBLIC_AUDIO_BASE}/${entry.file}`;
    },
    list: () => [...manifest.phrases],
  };
  if (!manifestPath) cached = bank;
  return bank;
}
