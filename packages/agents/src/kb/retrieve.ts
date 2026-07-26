import type { ScamPattern, WhitelistEntry } from "@kakicare/shared";

/**
 * Deterministic BM25 retrieval over the scam KB — no embeddings, no network,
 * no randomness. Whitelist entries are first-class docs so SAFE verdicts can
 * legally cite them in matchedPatternIds.
 *
 * English-only tokenizer (KB text is English); CJK is not indexed in Phase 1 —
 * mixed-language scams still hit via their English tokens, and Hunyuan reads
 * zh natively (DECISIONS #3).
 */

const K1 = 1.2;
const B = 0.75;
const DEFAULT_K = 5;

const STOPWORDS = new Set([
  "the", "a", "an", "and", "or", "to", "of", "in", "on", "for", "is", "are",
  "was", "be", "with", "your", "you", "it", "this", "that", "at", "by", "from",
  "as", "not", "no", "do", "does", "will", "can", "has", "have", "we", "our",
]);

export interface Scored {
  id: string;
  kind: "pattern" | "whitelist";
  score: number;
}

interface IndexedDoc {
  id: string;
  kind: "pattern" | "whitelist";
  tf: Map<string, number>;
  length: number;
}

export interface KbIndex {
  docs: IndexedDoc[];
  df: Map<string, number>;
  avgLength: number;
}

/** Dotted tokens survive whole ("gov.sg", "p.a") so domains stay searchable. */
export function tokenize(text: string): string[] {
  const matched =
    text.toLowerCase().normalize("NFKC").match(/[a-z0-9]+(?:\.[a-z0-9]+)*/g) ?? [];
  return matched.filter((t) => t.length > 1 && !STOPWORDS.has(t));
}

function docTokens(doc: ScamPattern | WhitelistEntry): string[] {
  const isPattern = "red_flags" in doc;
  const parts: string[] = isPattern
    ? [...doc.red_flags, doc.example_shape, doc.truth_note, doc.category]
    : [...doc.trust_signals, doc.example_shape, doc.truth_note, doc.sender_shape, doc.label];
  const tokens = parts.flatMap(tokenize);
  // keywords indexed at 2x weight — deterministic authoring lever
  const kw = (doc.keywords ?? []).flatMap(tokenize);
  return [...tokens, ...kw, ...kw];
}

export function buildIndex(kb: {
  patterns: ScamPattern[];
  whitelist: WhitelistEntry[];
}): KbIndex {
  const docs: IndexedDoc[] = [];
  const df = new Map<string, number>();
  const add = (doc: ScamPattern | WhitelistEntry, kind: "pattern" | "whitelist") => {
    const tokens = docTokens(doc);
    const tf = new Map<string, number>();
    for (const t of tokens) tf.set(t, (tf.get(t) ?? 0) + 1);
    for (const t of tf.keys()) df.set(t, (df.get(t) ?? 0) + 1);
    docs.push({ id: doc.id, kind, tf, length: tokens.length });
  };
  for (const p of kb.patterns) add(p, "pattern");
  for (const w of kb.whitelist) add(w, "whitelist");
  const avgLength = docs.reduce((sum, d) => sum + d.length, 0) / Math.max(docs.length, 1);
  return { docs, df, avgLength };
}

/** Always-positive idf — no negative-score edge cases. */
function idf(index: KbIndex, term: string): number {
  const df = index.df.get(term) ?? 0;
  return Math.log(1 + (index.docs.length - df + 0.5) / (df + 0.5));
}

/** Total order: score DESC, then id ASC — the determinism guarantee. */
export function compareScored(a: Scored, b: Scored): number {
  if (b.score !== a.score) return b.score - a.score;
  return a.id.localeCompare(b.id);
}

export function retrieve(index: KbIndex, text: string, k = DEFAULT_K): Scored[] {
  const queryTerms = [...new Set(tokenize(text))];
  const scored: Scored[] = [];
  for (const doc of index.docs) {
    let score = 0;
    for (const term of queryTerms) {
      const tf = doc.tf.get(term);
      if (!tf) continue;
      const norm = (tf * (K1 + 1)) / (tf + K1 * (1 - B + (B * doc.length) / index.avgLength));
      score += idf(index, term) * norm;
    }
    if (score > 0) scored.push({ id: doc.id, kind: doc.kind, score });
  }
  scored.sort(compareScored);
  return scored.slice(0, k);
}
