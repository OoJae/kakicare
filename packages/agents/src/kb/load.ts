import { readdirSync, readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import {
  KbFileSchema,
  SCAM_CATEGORIES,
  type ScamPattern,
  type UrlHeuristics,
  type WhitelistEntry,
} from "@kakicare/shared";
import { buildIndex, type KbIndex } from "./retrieve";

/**
 * Loads + validates the scam KB from data/scam-kb/ (same walk-up + cache
 * pattern as the phrase bank). Throws on any invariant violation — a broken
 * KB must fail loudly at boot, not misclassify quietly on stage.
 */

export interface ScamKb {
  patterns: ScamPattern[]; // sorted by id
  whitelist: WhitelistEntry[]; // sorted by id
  urlHeuristics: UrlHeuristics;
  byId: ReadonlyMap<string, ScamPattern | WhitelistEntry>;
  index: KbIndex;
}

const KB_DIR_REL = join("data", "scam-kb");
const SENTINEL = "whitelist.json";

const REAL_SCAM_CATEGORIES = SCAM_CATEGORIES.filter(
  (c) => c !== "legitimate" && c !== "unknown",
);

function findKbDir(): string {
  let dir = process.cwd();
  for (let i = 0; i < 6; i++) {
    const candidate = join(dir, KB_DIR_REL);
    try {
      readFileSync(join(candidate, SENTINEL));
      return candidate;
    } catch {
      const parent = dirname(dir);
      if (parent === dir) break;
      dir = parent;
    }
  }
  throw new Error(
    `Scam KB not found (looked for ${KB_DIR_REL}/${SENTINEL} upward from ${process.cwd()})`,
  );
}

let cached: ScamKb | undefined;

export function loadScamKb(dir?: string): ScamKb {
  if (cached && !dir) return cached;
  const kbDir = dir ?? findKbDir();

  const patterns: ScamPattern[] = [];
  const whitelist: WhitelistEntry[] = [];
  let urlHeuristics: UrlHeuristics | undefined;

  // sorted filenames → deterministic load order
  const files = readdirSync(kbDir)
    .filter((f) => f.endsWith(".json"))
    .sort();
  for (const file of files) {
    const parsed = KbFileSchema.parse(
      JSON.parse(readFileSync(join(kbDir, file), "utf-8")),
    );
    switch (parsed.kind) {
      case "patterns":
        for (const p of parsed.patterns) {
          if (p.category !== parsed.category) {
            throw new Error(
              `KB invariant: pattern ${p.id} category "${p.category}" != file category "${parsed.category}" (${file})`,
            );
          }
          patterns.push(p);
        }
        break;
      case "whitelist":
        whitelist.push(...parsed.entries);
        break;
      case "url_heuristics":
        if (urlHeuristics) {
          throw new Error("KB invariant: multiple url_heuristics files");
        }
        urlHeuristics = parsed;
        break;
    }
  }

  if (!urlHeuristics) throw new Error("KB invariant: url_heuristics missing");

  patterns.sort((a, b) => a.id.localeCompare(b.id));
  whitelist.sort((a, b) => a.id.localeCompare(b.id));

  const byId = new Map<string, ScamPattern | WhitelistEntry>();
  for (const doc of [...patterns, ...whitelist]) {
    if (byId.has(doc.id)) throw new Error(`KB invariant: duplicate id ${doc.id}`);
    byId.set(doc.id, doc);
  }

  const covered = new Set(patterns.map((p) => p.category));
  const missing = REAL_SCAM_CATEGORIES.filter((c) => !covered.has(c));
  if (missing.length > 0) {
    throw new Error(`KB invariant: categories without patterns: ${missing.join(", ")}`);
  }

  const kb: ScamKb = {
    patterns,
    whitelist,
    urlHeuristics,
    byId,
    index: buildIndex({ patterns, whitelist }),
  };
  if (!dir) cached = kb;
  return kb;
}
