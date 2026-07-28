import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { MOCK_TRANSCRIPTS } from "../asr/mock";
import { routeIntent } from "../llm/intent-rules";
import { tagMood } from "../llm/mood-rules";

const { messages } = JSON.parse(
  readFileSync("data/seed/messages.json", "utf-8"),
) as { messages: { id: string; text: string }[] };
const hero = messages.find((m) => m.id === "m01-hero-gov")!;

describe("intent rules — ordered, scam-first", () => {
  it("hero SMS routes scam_check, NOT family_call (order proof: it contains 'call ... transfer ... savings')", () => {
    expect(routeIntent(hero.text).intent).toBe("scam_check");
  });

  it("all 5 mock ASR transcripts map to sensible intents", () => {
    expect(routeIntent(MOCK_TRANSCRIPTS[0]!).intent).toBe("scam_check"); // hero read aloud
    expect(routeIntent(MOCK_TRANSCRIPTS[1]!).intent).toBe("scam_check"); // "help me check this message"
    expect(routeIntent(MOCK_TRANSCRIPTS[2]!).intent).toBe("med_query"); // 我吃药了
    expect(routeIntent(MOCK_TRANSCRIPTS[3]!).intent).toBe("family_call"); // Call Mei Ling
    expect(routeIntent(MOCK_TRANSCRIPTS[4]!).intent).toBe("checkin_reply"); // Good morning Kaki
  });

  it("gibberish → unknown with low confidence", () => {
    const result = routeIntent("banana helicopter 42");
    expect(result.intent).toBe("unknown");
    expect(result.confidence).toBeLessThan(0.5);
  });
});

describe("mood rules — low beats cheerful", () => {
  it.each([
    ["Haiz, so hot today. Never go out, nobody call.", "low"],
    ["Good morning! Went for a walk with my friend.", "cheerful"],
    ["Good morning, but I am very tired today.", "low"], // order proof
    ["Watching TV later.", "ok"],
    ["今天很好，去了公园。", "cheerful"],
    ["很累，膝盖痛。", "low"],
  ] as const)("%s → %s", (text, expected) => {
    expect(tagMood(text).moodTag).toBe(expected);
  });
});
