import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import type { Risk, ScamCategory } from "@kakicare/shared";
import { VerdictSchema } from "@kakicare/shared";
import { classify } from "../llm/mock-rules";

interface SeedMessage {
  id: string;
  text: string;
  expected: { risk: Risk; category: ScamCategory };
}

// Runs from repo root (vitest root = config location).
const { messages } = JSON.parse(
  readFileSync("data/seed/messages.json", "utf-8"),
) as { messages: SeedMessage[] };

describe("mock-rules classifier — the 12-message contract (proto eval harness)", () => {
  it("has all 12 seed messages", () => {
    expect(messages).toHaveLength(12);
  });

  it.each(messages.map((m) => [m.id, m] as const))(
    "%s classifies to expected verdict",
    (_id, message) => {
      const verdict = classify(message.text);
      expect(verdict.risk).toBe(message.expected.risk);
      expect(verdict.category).toBe(message.expected.category);
    },
  );

  it("every verdict passes the shared VerdictSchema (shape contract)", () => {
    for (const message of messages) {
      expect(() => VerdictSchema.parse(classify(message.text))).not.toThrow();
    }
  });

  it("unknown text gets the humble default, never false certainty", () => {
    const verdict = classify("hello, how are you today?");
    expect(verdict.risk).toBe("LOW");
    expect(verdict.category).toBe("unknown");
    expect(verdict.recommendedActions).toContain("tell_family");
  });
});
