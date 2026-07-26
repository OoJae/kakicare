import { z } from "zod";
import { RECOMMENDED_ACTIONS, SCAM_CATEGORIES } from "./verdict";

/**
 * Scam knowledge base schemas (guide §5.1). Vocabulary is locked to
 * verdict.ts — one vocabulary end-to-end, no mapping layer (DECISIONS #2:
 * the guide's `hang_up_ignore` folds into `block_sender`).
 */

export const KB_CHANNELS = [
  "sms",
  "whatsapp",
  "call",
  "email",
  "in_person",
] as const;
export type KbChannel = (typeof KB_CHANNELS)[number];

/** Real scam categories only — verdict-side pseudo-categories excluded. */
const KB_SCAM_CATEGORIES = SCAM_CATEGORIES.filter(
  (c) => c !== "legitimate" && c !== "unknown",
);

export const ScamPatternSchema = z.object({
  id: z.string().regex(/^[a-z][a-z0-9]*(?:-[a-z0-9]+)*-\d{3}$/),
  category: z
    .enum(SCAM_CATEGORIES)
    .refine((c) => c !== "legitimate" && c !== "unknown", {
      message: "patterns must use a real scam category",
    }),
  channel: z.array(z.enum(KB_CHANNELS)).min(1),
  red_flags: z.array(z.string().min(8)).min(2).max(6),
  example_shape: z.string().min(20),
  severity: z.enum(["HIGH", "MEDIUM"]),
  truth_note: z.string().min(20),
  advice: z.array(z.enum(RECOMMENDED_ACTIONS)).min(1),
  /** Optional retrieval booster — tokens indexed at double weight. */
  keywords: z.array(z.string()).optional(),
  explanation_keys: z
    .object({
      en: z.string(),
      zh: z.string(),
      hokkien_bank: z.string().optional(),
    })
    .optional(),
});
export type ScamPattern = z.infer<typeof ScamPatternSchema>;

export const WhitelistEntrySchema = z.object({
  id: z.string().regex(/^wl-[a-z0-9]+(?:-[a-z0-9]+)*-\d{3}$/),
  label: z.string(),
  /** What the legit sender looks like. */
  sender_shape: z.string().min(10),
  trust_signals: z.array(z.string().min(8)).min(2).max(6),
  example_shape: z.string().min(20),
  guidance_risk: z.enum(["SAFE", "LOW"]),
  truth_note: z.string().min(20),
  advice: z.array(z.enum(RECOMMENDED_ACTIONS)).min(1),
  keywords: z.array(z.string()).optional(),
});
export type WhitelistEntry = z.infer<typeof WhitelistEntrySchema>;

export const UrlHeuristicsSchema = z.object({
  kind: z.literal("url_heuristics"),
  suspicious_tlds: z.array(z.string().startsWith(".")),
  shortener_hosts: z.array(z.string()),
  /** Brand token in a host that is NOT one of its official hosts ⇒ lookalike. */
  brand_tokens: z.array(
    z.object({ token: z.string(), official_hosts: z.array(z.string()).min(1) }),
  ),
  trusted_suffixes: z.array(z.string().startsWith(".")),
});
export type UrlHeuristics = z.infer<typeof UrlHeuristicsSchema>;

export const KbFileSchema = z.discriminatedUnion("kind", [
  z.object({
    kind: z.literal("patterns"),
    category: z.enum(KB_SCAM_CATEGORIES as [string, ...string[]]),
    patterns: z.array(ScamPatternSchema).min(2),
  }),
  z.object({
    kind: z.literal("whitelist"),
    entries: z.array(WhitelistEntrySchema).min(1),
  }),
  UrlHeuristicsSchema,
]);
export type KbFile = z.infer<typeof KbFileSchema>;
