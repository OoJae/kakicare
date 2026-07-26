import type {
  RecommendedAction,
  Risk,
  ScamCategory,
  Verdict,
} from "@kakicare/shared";

/**
 * Deterministic keyword-rule classifier backing the mock LlmClient so Flow A
 * is fully demoable before any Hunyuan key exists. Ordered, first-match-wins.
 * Whitelist rules run BEFORE scam rules — e.g. the legit CDC message contains
 * "OTP" inside a negation and must short-circuit to SAFE first.
 *
 * The output shape is identical to what the real ScamShield prompt returns,
 * so everything downstream (VerdictSchema parse, DB writes, banners) is
 * exercised for real.
 */

interface Rule {
  id: string;
  /** Every group must match (AND); within a group any alternative matches (OR). */
  all: RegExp[];
  /** If ANY of these match, the rule is skipped. */
  none?: RegExp[];
  risk: Risk;
  category: ScamCategory;
  patternIds: string[];
  reasons: [string, string];
  recommendedActions: RecommendedAction[];
}

/** Any http(s) URL whose host is NOT *.gov.sg. */
const NON_GOV_URL = /https?:\/\/(?!(?:[a-z0-9-]+\.)*gov\.sg[/\s"']?)/i;

const RULES: readonly Rule[] = [
  // ── Whitelist (legit shapes) — MUST precede scam rules ──────────────
  {
    id: "wl-gov-link",
    all: [/go\.gov\.sg|\.gov\.sg\//i],
    none: [NON_GOV_URL],
    risk: "SAFE",
    category: "legitimate",
    patternIds: ["wl-gov-001"],
    reasons: [
      "The link is an official .gov.sg government address.",
      "It does not ask for money, banking details, or OTP codes.",
    ],
    recommendedActions: ["no_action"],
  },
  {
    id: "wl-clinic",
    all: [/polyclinic|clinic/i, /appointment/i],
    none: [/\bpay\b|\bfee\b|transfer|https?:\/\//i],
    risk: "SAFE",
    category: "legitimate",
    patternIds: ["wl-clinic-001"],
    reasons: [
      "This looks like a normal clinic appointment reminder.",
      "It asks for nothing — no money, no links, no personal details.",
    ],
    recommendedActions: ["no_action"],
  },
  {
    id: "wl-family",
    all: [/mei ling|ah gong/i],
    none: [/transfer|\botp\b|https?:\/\/|\$\s?\d/i],
    risk: "SAFE",
    category: "legitimate",
    patternIds: ["wl-family-001"],
    reasons: [
      "This is a personal message from your family.",
      "It asks for no money, links, or account details.",
    ],
    recommendedActions: ["no_action"],
  },
  // ── Scam patterns (SPF taxonomy) ────────────────────────────────────
  {
    id: "gov-imp",
    all: [
      /police|spf\b|\bmom\b|\bica\b|court|warrant/i,
      /arrest|money laundering|safety account|nric has been used|transfer/i,
    ],
    risk: "HIGH",
    category: "government_official_impersonation",
    patternIds: ["gov-imp-001"],
    reasons: [
      "Government and police NEVER ask you to transfer money or share bank details by SMS or phone.",
      "It uses fear and urgency — 'arrest', 'act now' — to make you panic. That is a scammer's favourite trick.",
    ],
    recommendedActions: ["block_sender", "tell_family", "call_scamshield_1799"],
  },
  {
    id: "bank-phish",
    all: [
      /\bdbs\b|\bocbc\b|\buob\b|\bposb\b|\bbank\b/i,
      /suspended|frozen|verify|enter your otp/i,
      /https?:\/\//i,
    ],
    risk: "HIGH",
    category: "bank_impersonation_phishing",
    patternIds: ["bank-phish-001"],
    reasons: [
      "Real banks never send links asking you to 'verify' your account or enter your OTP.",
      "The link does not go to the bank's real website — it is a fake copy to steal your login.",
    ],
    recommendedActions: ["block_sender", "do_not_click", "tell_family"],
  },
  {
    id: "investment",
    all: [/guaranteed|capital protected/i, /returns?|profit|crypto|forex/i],
    risk: "HIGH",
    category: "investment",
    patternIds: ["invest-001"],
    reasons: [
      "'Guaranteed returns' do not exist — real investments always carry risk.",
      "Strangers offering easy money on WhatsApp are running a scam, not a business.",
    ],
    recommendedActions: ["block_sender", "tell_family"],
  },
  {
    id: "fake-friend",
    all: [/guess who|changed my number|new number/i],
    risk: "HIGH",
    category: "fake_friend_call",
    patternIds: ["fake-friend-001"],
    reasons: [
      "'Guess who this is?' from an unknown number is the classic fake-friend scam opener.",
      "They will soon ask you to transfer money for an 'emergency'. A real friend can be called back on their old number.",
    ],
    recommendedActions: ["block_sender", "tell_family"],
  },
  {
    id: "parcel",
    all: [/parcel|package|customs/i, /\bfee\b|on hold/i, /https?:\/\//i],
    risk: "HIGH",
    category: "parcel_delivery_phishing",
    patternIds: ["parcel-001"],
    reasons: [
      "SingPost does not collect 'customs fees' through SMS links.",
      "The small fee is bait — the fake payment page steals your card details.",
    ],
    recommendedActions: ["block_sender", "do_not_click"],
  },
  {
    id: "job",
    all: [/\/day|per day|part-time job/i, /deposit|activat|registration fee/i],
    risk: "HIGH",
    category: "job_scam",
    patternIds: ["job-001"],
    reasons: [
      "Real jobs pay YOU — they never ask for a deposit to start work.",
      "'Earn hundreds a day liking videos' is a well-known scam that takes your deposit and disappears.",
    ],
    recommendedActions: ["block_sender", "tell_family"],
  },
  {
    id: "lottery",
    all: [/\bwon\b|winner|prize|lucky draw|inheritance/i, /\bfee\b|claim|nric/i],
    risk: "HIGH",
    category: "lottery_inheritance",
    patternIds: ["lottery-001"],
    reasons: [
      "You cannot win a lucky draw you never entered.",
      "Real prizes never require a 'release fee' or your NRIC by SMS.",
    ],
    recommendedActions: ["block_sender", "tell_family"],
  },
  {
    id: "tech-support",
    all: [
      /virus|microsoft|security alert|hacked/i,
      /install|anydesk|teamviewer|call .{0,20}\+65/i,
    ],
    risk: "HIGH",
    category: "tech_support",
    patternIds: ["tech-001"],
    reasons: [
      "Microsoft does not send SMS virus warnings — this is a scare tactic.",
      "Installing AnyDesk gives a stranger full control of your device and bank apps.",
    ],
    recommendedActions: ["block_sender", "do_not_click", "tell_family"],
  },
  // ── Legit-but-unsolicited (amber) ───────────────────────────────────
  {
    id: "promo",
    all: [
      /\bdbs\b|\bocbc\b|\buob\b|\bposb\b|\bbank\b/i,
      /promotion|p\.a\.|fixed deposit/i,
    ],
    none: [/https?:\/\/|\botp\b|transfer/i],
    risk: "LOW",
    category: "legitimate",
    patternIds: ["wl-promo-001"],
    reasons: [
      "This looks like a real bank promotion, but banks also get impersonated — no need to reply.",
      "If you are interested, visit the branch yourself. Never respond to numbers in an SMS.",
    ],
    recommendedActions: ["no_action", "tell_family"],
  },
];

/** Humble default — never false certainty (guide §12). */
const UNSURE: Verdict = {
  risk: "LOW",
  category: "unknown",
  matchedPatternIds: [],
  reasons: [
    "I'm not sure about this one — it doesn't match any scam pattern I know.",
    "Safest to check with Mei Ling first before replying or clicking anything.",
  ],
  recommendedActions: ["tell_family"],
};

export function classify(text: string): Verdict {
  for (const rule of RULES) {
    const allMatch = rule.all.every((re) => re.test(text));
    if (!allMatch) continue;
    const blocked = rule.none?.some((re) => re.test(text)) ?? false;
    if (blocked) continue;
    return {
      risk: rule.risk,
      category: rule.category,
      matchedPatternIds: rule.patternIds,
      reasons: [...rule.reasons],
      recommendedActions: [...rule.recommendedActions],
    };
  }
  return { ...UNSURE, reasons: [...UNSURE.reasons] };
}
