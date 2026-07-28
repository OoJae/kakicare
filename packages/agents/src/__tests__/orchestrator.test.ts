import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import type { OrchestratorContext } from "@kakicare/shared";
import { CodeAgentPlatform } from "../orchestrator";

const { messages } = JSON.parse(
  readFileSync("data/seed/messages.json", "utf-8"),
) as { messages: { id: string; text: string }[] };
const hero = messages.find((m) => m.id === "m01-hero-gov")!;

const platform = new CodeAgentPlatform();
const ctx: OrchestratorContext = {
  seniorName: "Tan Ah Gong",
  seniorLang: "zh",
  caregiverName: "Mei Ling",
  nextDose: { medName: "Metformin", dose: "500mg", timeLabel: "8:00 pm" },
  recentScamCount: 2,
};

const voice = (transcript: string) =>
  platform.runOrchestrator(
    { type: "voice_utterance", seniorId: "s1", transcript, lang: "en" },
    ctx,
  );

describe("orchestrator v2 — voice intent routing (mock path)", () => {
  it("hero transcript → scam_check → HIGH verdict + caregiver alert action", async () => {
    const result = await voice(hero.text);
    expect(result.intent).toBe("scam_check");
    expect(result.verdict?.risk).toBe("HIGH");
    expect(result.phraseId).toBe("warn_gov_imp");
    expect(result.actions.map((a) => a.type)).toEqual([
      "log_scam_check",
      "blocklist_add",
      "alert_caregiver",
    ]);
  });

  it("med query with next dose in ctx → composed reply, no actions", async () => {
    const result = await voice("我吃药了。");
    expect(result.intent).toBe("med_query");
    expect(result.replyText).toContain("Metformin");
    expect(result.replyText).toContain("8:00 pm");
    expect(result.actions).toEqual([]);
  });

  it("med query without nextDose → empty-day copy", async () => {
    const result = await platform.runOrchestrator(
      { type: "voice_utterance", seniorId: "s1", transcript: "我吃药了。", lang: "zh" },
      { ...ctx, nextDose: undefined },
    );
    expect(result.replyText).toContain("今天没有药");
  });

  it("family_call → suggest_call action + call_family_first phrase", async () => {
    const result = await voice("Call Mei Ling for me.");
    expect(result.intent).toBe("family_call");
    expect(result.phraseId).toBe("call_family_first");
    expect(result.actions[0]).toEqual({
      type: "suggest_call",
      payload: { caregiverName: "Mei Ling" },
    });
  });

  it("checkin_reply → mood-tagged log_checkin + good_job", async () => {
    const result = await voice("Good morning Kaki, today I feel quite good.");
    expect(result.intent).toBe("checkin_reply");
    expect(result.phraseId).toBe("good_job");
    const action = result.actions[0]!;
    expect(action.type).toBe("log_checkin");
    expect(action.payload.moodTag).toBe("cheerful");
  });

  it("gibberish → unknown, humble reply, no actions", async () => {
    const result = await voice("banana helicopter 42");
    expect(result.intent).toBe("unknown");
    expect(result.actions).toEqual([]);
  });

  it("works without ctx (degrades to defaults)", async () => {
    const result = await platform.runOrchestrator({
      type: "voice_utterance",
      seniorId: "s1",
      transcript: "Call Mei Ling for me.",
      lang: "en",
    });
    expect(result.actions[0]!.payload.caregiverName).toBe("your family");
  });
});
