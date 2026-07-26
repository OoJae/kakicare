// Lives in adapters (not shared) because it reads a file: @kakicare/shared
// stays platform-free with no node types. The function under test is shared's.
import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { extractSenderPattern } from "@kakicare/shared";

const { messages } = JSON.parse(
  readFileSync("data/seed/messages.json", "utf-8"),
) as { messages: { id: string; text: string }[] };
const byId = new Map(messages.map((m) => [m.id, m.text]));

describe("extractSenderPattern", () => {
  it("hero SMS → the +65 officer number (not the SPF ref code)", () => {
    expect(extractSenderPattern(byId.get("m01-hero-gov")!)).toBe("+65 8123 4567");
  });

  it("bank phish (no phone) → lookalike URL host", () => {
    expect(extractSenderPattern(byId.get("m02-bank-phish")!)).toBe("dbs-secure-sg.com");
  });

  it("lottery → bare local mobile from PayNow instruction", () => {
    expect(extractSenderPattern(byId.get("m07-lottery")!)).toBe("9123 4567");
  });

  it("reference codes never match as phones", () => {
    expect(extractSenderPattern("Ref: SPF-2026-08814. Please respond.")).toBeNull();
  });

  it("clinic landline (6355 3000) is not treated as a mobile", () => {
    expect(extractSenderPattern(byId.get("m09-clinic")!)).toBeNull();
  });

  it("plain text with no sender → null", () => {
    expect(extractSenderPattern("hello ah gong, dinner tonight?")).toBeNull();
  });
});
