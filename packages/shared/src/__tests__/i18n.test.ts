import { describe, expect, it } from "vitest";
import { en, t, zh } from "../i18n";

describe("i18n", () => {
  it("zh covers every en key (satisfies-enforced, belt-and-braces at runtime)", () => {
    expect(Object.keys(zh).sort()).toEqual(Object.keys(en).sort());
  });

  it("hokkien falls back to zh for missing keys", () => {
    expect(t("hokkien", "senior.home.nextDose")).toBe(zh["senior.home.nextDose"]);
  });

  it("hokkien overrides where defined", () => {
    expect(t("hokkien", "verdict.HIGH")).toContain("Chit-ê");
  });
});
