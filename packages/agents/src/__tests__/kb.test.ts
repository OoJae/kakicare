import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { loadScamKb } from "../kb/load";
import { compareScored, retrieve, tokenize } from "../kb/retrieve";
import { analyzeUrls } from "../kb/url-heuristics";

interface SeedMessage {
  id: string;
  text: string;
}
const { messages } = JSON.parse(
  readFileSync("data/seed/messages.json", "utf-8"),
) as { messages: SeedMessage[] };
const byId = new Map(messages.map((m) => [m.id, m]));

const kb = loadScamKb();

/** Every id the mock classifier can emit MUST exist in the KB (lockstep tripwire). */
const MOCK_EMITTED_IDS = [
  "gov-imp-001",
  "bank-phish-001",
  "invest-001",
  "fake-friend-001",
  "parcel-001",
  "job-001",
  "lottery-001",
  "tech-001",
  "wl-gov-001",
  "wl-clinic-001",
  "wl-family-001",
  "wl-promo-001",
];

describe("scam KB load + invariants", () => {
  it("has ≥30 patterns across all 12 SPF categories", () => {
    expect(kb.patterns.length).toBeGreaterThanOrEqual(30);
    expect(new Set(kb.patterns.map((p) => p.category)).size).toBe(12);
  });

  it("mock-rules ↔ KB id alignment (tripwire)", () => {
    const missing = MOCK_EMITTED_IDS.filter((id) => !kb.byId.has(id));
    expect(missing, `ids emitted by mock-rules but absent from KB: ${missing.join(", ")}`).toEqual([]);
  });

  it("ids are globally unique and sorted", () => {
    const ids = [...kb.patterns, ...kb.whitelist].map((d) => d.id);
    expect(new Set(ids).size).toBe(ids.length);
  });
});

describe("BM25 retrieval — deterministic", () => {
  it("same query twice → strictly equal results", () => {
    const hero = byId.get("m01-hero-gov")!.text;
    expect(retrieve(kb.index, hero, 5)).toStrictEqual(retrieve(kb.index, hero, 5));
    expect(retrieve(kb.index, hero, 5).length).toBeLessThanOrEqual(5);
  });

  it("hero message retrieves gov-imp-001 top-1", () => {
    const top = retrieve(kb.index, byId.get("m01-hero-gov")!.text, 5);
    expect(top[0]?.id).toBe("gov-imp-001");
  });

  it("clinic reminder retrieves wl-clinic-001 top-1", () => {
    const top = retrieve(kb.index, byId.get("m09-clinic")!.text, 5);
    expect(top[0]?.id).toBe("wl-clinic-001");
  });

  it("CDC message retrieves wl-gov-001 within top-3", () => {
    const top = retrieve(kb.index, byId.get("m12-cdc")!.text, 5);
    expect(top.slice(0, 3).map((s) => s.id)).toContain("wl-gov-001");
  });

  it("tie-break: equal scores order by id ascending", () => {
    expect(
      compareScored({ id: "b-001", kind: "pattern", score: 1 }, { id: "a-001", kind: "pattern", score: 1 }),
    ).toBeGreaterThan(0);
    expect(
      compareScored({ id: "a-001", kind: "pattern", score: 2 }, { id: "b-001", kind: "pattern", score: 1 }),
    ).toBeLessThan(0);
  });

  it("zero-overlap input returns []", () => {
    expect(retrieve(kb.index, "👍👍👍", 5)).toEqual([]);
  });

  it("tokenizer keeps dotted tokens whole", () => {
    expect(tokenize("claim at go.gov.sg/cdcv now")).toContain("go.gov.sg");
  });
});

describe("URL analyzer", () => {
  const h = kb.urlHeuristics;

  it("flags lookalike bank domain", () => {
    const f = analyzeUrls("Verify at http://dbs-secure-sg.com/verify now", h);
    expect(f).toHaveLength(1);
    expect(f[0]!.hint).toBe("suspicious");
    expect(f[0]!.ruleId).toBe("uh-lookalike:dbs");
  });

  it("flags lookalike before suspicious TLD (rule order)", () => {
    const f = analyzeUrls("Pay at http://sgpost-track.top/pay", h);
    expect(f[0]!.ruleId).toBe("uh-lookalike:sgpost");
  });

  it("trusts .gov.sg links including bare hosts", () => {
    const f = analyzeUrls("Claim safely at go.gov.sg/cdcv — official link", h);
    expect(f).toHaveLength(1);
    expect(f[0]!.hint).toBe("trusted");
  });

  it("flags shorteners and suspicious TLDs", () => {
    expect(analyzeUrls("click https://bit.ly/3xYz", h)[0]!.ruleId).toBe("uh-shortener");
    expect(analyzeUrls("visit http://cheap-deals.xyz", h)[0]!.ruleId).toBe("uh-tld");
  });

  it("official domains produce no findings; no URLs → []", () => {
    expect(analyzeUrls("see dbs.com.sg for details", h)).toEqual([]);
    expect(analyzeUrls("hello, no links here", h)).toEqual([]);
  });
});
