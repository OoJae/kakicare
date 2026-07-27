import { describe, expect, it } from "vitest";
import type { ChatResult, LlmClient } from "@kakicare/adapters";
import { parseMedLabel } from "../healthkaki";

const LABEL_LINES = [
  "TAN AH GONG",
  "AMLODIPINE TAB 5MG",
  "TAKE ONE TABLET EVERY MORNING",
  "QTY 30",
  "ANG MO KIO POLYCLINIC",
];

describe("parseMedLabel", () => {
  it("mock path parses the canned amlodipine regimen", async () => {
    const parsed = await parseMedLabel(LABEL_LINES);
    expect(parsed).toEqual({
      drug: "Amlodipine",
      dose: "5mg",
      times: ["08:00"],
      frequency: "daily",
      critical: true,
    });
  });

  it("garbage output twice → null (retry-once proven)", async () => {
    let calls = 0;
    const garbage: LlmClient = {
      provider: "mock",
      async chat(): Promise<ChatResult> {
        calls++;
        return { content: "not json at all", model: "garbage", latencyMs: 1 };
      },
    };
    const parsed = await parseMedLabel(LABEL_LINES, garbage);
    expect(parsed).toBeNull();
    expect(calls).toBe(2);
  });
});
