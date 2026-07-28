import { describe, expect, it } from "vitest";
import {
  composeDailyDigest,
  composeMoodAlert,
  latestMoodPerDay,
  shouldSendMoodAlert,
  type MoodTag,
} from "..";

describe("shouldSendMoodAlert", () => {
  it.each([
    [["low", "low", "low"], true],
    [["low", "low", "ok"], false], // reset on non-low
    [["ok", "low", "low"], false], // latest day not low
    [["low", "low"], false], // fewer than 3 days
    [["low", "low", "low", "cheerful"], true], // 4th old day irrelevant
    [[], false],
  ] as [MoodTag[], boolean][])("%j → %s", (moods, expected) => {
    expect(shouldSendMoodAlert(moods)).toBe(expected);
  });
});

describe("latestMoodPerDay", () => {
  const at = (day: number, hour: number) => new Date(2026, 6, day, hour, 0, 0);

  it("collapses same-day re-check-ins to the latest and orders newest day first", () => {
    const moods = latestMoodPerDay([
      { moodTag: "low", createdAt: at(27, 9) },
      { moodTag: "cheerful", createdAt: at(27, 15) }, // later same day wins
      { moodTag: "low", createdAt: at(26, 9) },
      { moodTag: "ok", createdAt: at(25, 9) },
    ]);
    expect(moods).toEqual(["cheerful", "low", "ok"]);
  });
});

describe("composeMoodAlert — gentle, never alarmist", () => {
  it("has no alarm words", () => {
    const { title, body } = composeMoodAlert("Tan Ah Gong");
    expect(title).toContain("a bit low");
    expect(body).toContain("brighten him right up");
    expect(`${title} ${body}`).not.toMatch(/alert|warning|depress|urgent|!/i);
  });
});

describe("composeDailyDigest truth table", () => {
  const base = {
    seniorName: "Ah Gong",
    dosesTaken: 4,
    dosesTotal: 4,
    scamsBlocked: 1,
    lastMoods: ["cheerful"] as MoodTag[],
    checkinDone: true,
  };

  it("all-good day", () => {
    expect(composeDailyDigest(base)).toBe(
      "Ah Gong took all his medicine today ✓ · 1 scam SMS blocked and handled · morning check-in: cheerful 😊",
    );
  });

  it("missed-dose day", () => {
    expect(
      composeDailyDigest({ ...base, dosesTaken: 3, scamsBlocked: 0, lastMoods: ["ok"] }),
    ).toBe(
      "Ah Gong took 3 of 4 doses — Kaki reminded him about the rest · no scam messages today · morning check-in: ok 🙂",
    );
  });

  it("low-mood streak day", () => {
    expect(
      composeDailyDigest({ ...base, scamsBlocked: 0, lastMoods: ["low", "low", "low"] }),
    ).toBe(
      "Ah Gong took all his medicine today ✓ · no scam messages today · he's sounded a bit low lately — a call from you would mean a lot",
    );
  });

  it("empty day", () => {
    expect(
      composeDailyDigest({
        ...base,
        dosesTaken: 0,
        dosesTotal: 0,
        scamsBlocked: 0,
        lastMoods: [],
        checkinDone: false,
      }),
    ).toBe(
      "No medicine scheduled today · no scam messages today · no check-in yet this morning",
    );
  });
});
