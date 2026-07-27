import { describe, expect, it } from "vitest";
import {
  classifyOverdueDose,
  composeEscalationAlert,
  composeResolutionAlert,
  MedParseSchema,
  normalizeDrugName,
  upcomingDoseTimes,
  type EscalationConfig,
} from "..";

const NOW = new Date(2026, 6, 27, 12, 0, 0); // local noon

describe("upcomingDoseTimes", () => {
  it("skips today's past times, keeps today's future + all tomorrow", () => {
    const out = upcomingDoseTimes(["08:00", "20:00"], NOW);
    expect(out).toHaveLength(3); // today 20:00 + tomorrow 08:00 + tomorrow 20:00
    expect(out[0]!.getHours()).toBe(20);
    expect(out[0]!.getDate()).toBe(NOW.getDate());
    expect(out[1]!.getDate()).toBe(NOW.getDate() + 1);
  });

  it("includes a dose scheduled exactly now", () => {
    const out = upcomingDoseTimes(["12:00"], NOW);
    expect(out[0]!.getTime()).toBe(NOW.getTime());
    expect(out).toHaveLength(2);
  });

  it("sorted ascending and deduped", () => {
    const out = upcomingDoseTimes(["21:00", "13:00", "13:00"], NOW);
    expect(out.map((d) => d.getTime())).toEqual(
      [...out.map((d) => d.getTime())].sort((a, b) => a - b),
    );
    expect(out).toHaveLength(4);
  });
});

describe("normalizeDrugName", () => {
  it("title-cases and collapses whitespace", () => {
    expect(normalizeDrugName("  AMLODIPINE   tab ")).toBe("Amlodipine Tab");
    expect(normalizeDrugName("metformin")).toBe("Metformin");
  });
});

describe("MedParseSchema", () => {
  const valid = { drug: "Amlodipine", dose: "5mg", times: ["08:00"], frequency: "daily", critical: true };

  it("accepts a valid parse", () => {
    expect(MedParseSchema.parse(valid)).toEqual(valid);
  });

  it.each([
    ["bad hour", { ...valid, times: ["25:00"] }],
    ["missing zero-pad", { ...valid, times: ["8:00"] }],
    ["empty times", { ...valid, times: [] }],
    ["too many times", { ...valid, times: ["01:00", "02:00", "03:00", "04:00", "05:00"] }],
  ])("rejects %s", (_label, input) => {
    expect(() => MedParseSchema.parse(input)).toThrow();
  });
});

describe("classifyOverdueDose", () => {
  const cfg: EscalationConfig = { escalateAfterMin: 30, missedAfterMin: 120, maxAgeMin: 240 };
  const minsAgo = (m: number) => new Date(NOW.getTime() - m * 60_000);

  it.each([
    ["critical fresh", { scheduledAt: minsAgo(10), status: "pending", critical: true }, "none"],
    ["critical overdue", { scheduledAt: minsAgo(31), status: "pending", critical: true }, "escalate"],
    ["non-critical overdue < missed window", { scheduledAt: minsAgo(60), status: "pending", critical: false }, "none"],
    ["non-critical missed", { scheduledAt: minsAgo(121), status: "pending", critical: false }, "miss"],
    ["ancient critical → silent miss (reboot safety)", { scheduledAt: minsAgo(300), status: "pending", critical: true }, "miss_silent"],
    ["already taken", { scheduledAt: minsAgo(300), status: "taken", critical: true }, "none"],
    ["already escalated", { scheduledAt: minsAgo(60), status: "escalated", critical: true }, "none"],
  ] as const)("%s → %s", (_label, dose, expected) => {
    expect(classifyOverdueDose({ ...dose, scheduledAt: dose.scheduledAt }, NOW, cfg)).toBe(expected);
  });
});

describe("alert copy — dignified, never alarmist", () => {
  it("escalation", () => {
    const { title, body } = composeEscalationAlert({
      seniorName: "Tan Ah Gong",
      medName: "Metformin",
      timeLabel: "8:00 pm",
      overdueMin: 31,
    });
    expect(title).toBe("Metformin 8:00 pm dose not confirmed yet");
    expect(body).toContain("most times he's just busy");
    expect(body).not.toMatch(/emergency|danger|urgent/i);
  });

  it("resolution", () => {
    const { title, body } = composeResolutionAlert({
      seniorName: "Tan Ah Gong",
      medName: "Metformin",
      timeLabel: "8:00 pm",
    });
    expect(title).toContain("all okay now");
    expect(body).toContain("nothing needed from you");
  });
});
