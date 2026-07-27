import { describe, expect, it } from "vitest";
import { loadPhraseBank } from "../tts/phrase-bank";

describe("phrase bank", () => {
  const bank = loadPhraseBank();

  it("resolves warn_gov_imp to a public audio URL", () => {
    expect(bank.url("warn_gov_imp")).toMatch(/^\/audio\/hokkien\/.+\.(wav|mp3)$/);
  });

  it("med_reminder exists (ReminderOverlay depends on it)", () => {
    expect(bank.get("med_reminder")).toBeDefined();
  });

  it("unknown id throws", () => {
    expect(() => bank.url("nonexistent")).toThrow(/Unknown phrase id/);
  });
});
