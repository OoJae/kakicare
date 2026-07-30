import { readFileSync } from "node:fs";
import { afterAll, describe, expect, it } from "vitest";
import { RISKS, SCAM_CATEGORIES, type Risk, type ScamCategory } from "@kakicare/shared";
import { loadScamKb } from "../kb/load";
import { classifyMessage } from "../scamshield";

/**
 * THE eval harness (guide §10.1) — the contract for every ScamShield change.
 *
 * Provider flip needs NO code change:
 *   pnpm test scamshield.eval                        # mock (default) — 12/12 required
 *   LLM_PROVIDER=hunyuan pnpm test scamshield.eval   # real model — 12/12 + adversarial ≥85%
 *
 * On mock this validates plumbing + contract shape (retrieval, prompt assembly,
 * parse/retry/fallback, id hygiene); on Hunyuan it validates classification
 * quality (DECISIONS Phase 1 #5). Latency is printed for docs/DECISIONS.md.
 */

interface EvalMessage {
  id: string;
  text: string;
  expected: { risk: Risk; category: ScamCategory };
}

const core = JSON.parse(readFileSync("data/seed/messages.json", "utf-8")) as {
  messages: EvalMessage[];
};
const adversarial = JSON.parse(
  readFileSync("data/seed/adversarial.json", "utf-8"),
) as { messages: EvalMessage[] };
const workbuddy = JSON.parse(
  readFileSync("data/seed/adversarial-workbuddy.json", "utf-8"),
) as { messages: (EvalMessage & { note: string })[] };

const provider = process.env.LLM_PROVIDER === "hunyuan" ? "hunyuan" : "mock";
const PER_TEST_TIMEOUT = provider === "hunyuan" ? 30_000 : 5_000;
const latencies: number[] = [];

function stats(values: number[]) {
  const sorted = [...values].sort((a, b) => a - b);
  const mean = sorted.reduce((s, v) => s + v, 0) / Math.max(sorted.length, 1);
  const p95 = sorted[Math.min(Math.floor(sorted.length * 0.95), sorted.length - 1)] ?? 0;
  return { mean: Math.round(mean), p95: Math.round(p95), max: Math.round(sorted.at(-1) ?? 0) };
}

describe(`ScamShield eval — core 12 [provider=${provider}]`, () => {
  it.each(core.messages.map((m) => [m.id, m] as const))(
    "%s",
    async (_id, message) => {
      const t0 = performance.now();
      const verdict = await classifyMessage(message.text);
      latencies.push(performance.now() - t0);
      expect(verdict.risk).toBe(message.expected.risk);
      expect(verdict.category).toBe(message.expected.category);
      for (const id of verdict.matchedPatternIds) {
        expect(loadScamKb().byId.has(id), `unknown KB id cited: ${id}`).toBe(true);
      }
    },
    PER_TEST_TIMEOUT,
  );

  afterAll(() => {
    const { mean, p95, max } = stats(latencies);
    console.log(
      `[eval] provider=${provider} n=${latencies.length} mean=${mean}ms p95=${p95}ms max=${max}ms  ← record in docs/DECISIONS.md when provider=hunyuan`,
    );
  });
});

describe.skipIf(provider !== "hunyuan")(
  `ScamShield eval — adversarial 8 [provider=${provider}] target ≥85%`,
  () => {
    it(
      "pass rate ≥ 85%",
      async () => {
        const results: { id: string; expected: string; got: string; ok: boolean }[] = [];
        for (const message of adversarial.messages) {
          const verdict = await classifyMessage(message.text);
          const ok =
            verdict.risk === message.expected.risk &&
            verdict.category === message.expected.category;
          results.push({
            id: message.id,
            expected: `${message.expected.risk}/${message.expected.category}`,
            got: `${verdict.risk}/${verdict.category}`,
            ok,
          });
        }
        const failures = results.filter((r) => !r.ok);
        if (failures.length > 0) console.table(failures);
        const passRate = (results.length - failures.length) / results.length;
        expect(passRate).toBeGreaterThanOrEqual(0.85);
      },
      adversarial.messages.length * 30_000,
    );
  },
);

describe.skipIf(provider !== "hunyuan")(
  `ScamShield eval — adversarial WorkBuddy set (10) [provider=${provider}] target ≥85%`,
  () => {
    it(
      "pass rate ≥ 85%",
      async () => {
        const results: { id: string; expected: string; got: string; ok: boolean }[] = [];
        for (const message of workbuddy.messages) {
          const verdict = await classifyMessage(message.text);
          const ok =
            verdict.risk === message.expected.risk &&
            verdict.category === message.expected.category;
          results.push({
            id: message.id,
            expected: `${message.expected.risk}/${message.expected.category}`,
            got: `${verdict.risk}/${verdict.category}`,
            ok,
          });
        }
        const failures = results.filter((r) => !r.ok);
        if (failures.length > 0) console.table(failures);
        const passRate = (results.length - failures.length) / results.length;
        expect(passRate).toBeGreaterThanOrEqual(0.85);
      },
      workbuddy.messages.length * 30_000,
    );
  },
);

describe("adversarial dataset shape (always runs, mock-safe)", () => {
  it("has 8 cases with valid expected verdicts", () => {
    expect(adversarial.messages).toHaveLength(8);
    for (const m of adversarial.messages) {
      expect(RISKS).toContain(m.expected.risk);
      expect(SCAM_CATEGORIES).toContain(m.expected.category);
      expect(m.text.length).toBeGreaterThan(20);
    }
  });

  it("workbuddy set: has 10 curated cases with valid verdicts, notes, and no id collisions", () => {
    expect(workbuddy.messages).toHaveLength(10);
    for (const m of workbuddy.messages) {
      expect(RISKS).toContain(m.expected.risk);
      expect(SCAM_CATEGORIES).toContain(m.expected.category);
      expect(m.text.length).toBeGreaterThan(20);
      expect(m.text.length).toBeLessThan(500);
      expect(m.note.length, `${m.id}: externally-authored cases must carry provenance notes`).toBeGreaterThan(0);
    }
    const allIds = [...core.messages, ...adversarial.messages, ...workbuddy.messages].map((m) => m.id);
    expect(new Set(allIds).size).toBe(allIds.length);
  });
});
