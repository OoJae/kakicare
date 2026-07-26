import { z } from "zod";

export const RISKS = ["HIGH", "MEDIUM", "LOW", "SAFE"] as const;
export type Risk = (typeof RISKS)[number];

/** SPF taxonomy (guide §5.1) + verdict-only pseudo-categories. */
export const SCAM_CATEGORIES = [
  "government_official_impersonation",
  "bank_impersonation_phishing",
  "investment",
  "fake_friend_call",
  "ecommerce",
  "job_scam",
  "tech_support",
  "loan",
  "lottery_inheritance",
  "romance",
  "parcel_delivery_phishing",
  "fake_buyer_paynow_overpay",
  "legitimate",
  "unknown",
] as const;
export type ScamCategory = (typeof SCAM_CATEGORIES)[number];

export const RECOMMENDED_ACTIONS = [
  "block_sender",
  "tell_family",
  "do_not_click",
  "call_scamshield_1799",
  "no_action",
] as const;
export type RecommendedAction = (typeof RECOMMENDED_ACTIONS)[number];

/**
 * THE contract between ScamShield (mock rules, Hunyuan, ADP) and everything
 * downstream (DB writes, UI banners, caregiver alerts). Always parse LLM
 * output through this schema — never trust shape (principle 6).
 */
export const VerdictSchema = z.object({
  risk: z.enum(RISKS),
  category: z.enum(SCAM_CATEGORIES),
  matchedPatternIds: z.array(z.string()),
  reasons: z.array(z.string()).min(1).max(3),
  recommendedActions: z.array(z.enum(RECOMMENDED_ACTIONS)),
});
export type Verdict = z.infer<typeof VerdictSchema>;
