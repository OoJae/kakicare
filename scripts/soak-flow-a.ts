/**
 * Flow A soak (guide §10.5 SLOs): N consecutive hero-SMS runs, each asserting
 * HIGH verdict + persisted check + exactly one new unread alert.
 *
 *   pnpm soak                # 10 runs (Phase 1 done-when)
 *   pnpm soak --runs=20      # Phase 4 hardening soak
 *
 * Sleeps 4s between runs — strictly ABOVE the 3s dedupe TTL in
 * apps/web/src/app/api/scam-check/route.ts, so dedupe never masks a run.
 * Requires: pnpm dev running + Postgres up (preflight checks both).
 */
import { readFileSync } from "node:fs";
import { ScamCheckResponseSchema, AlertsResponseSchema } from "@kakicare/shared";

const BASE = process.env.SOAK_BASE_URL ?? "http://localhost:3210";
const runsArg = process.argv.find((a) => a.startsWith("--runs="));
const RUNS = runsArg ? Number(runsArg.split("=")[1]) : 10;
const SLEEP_MS = 4_000;

const { messages } = JSON.parse(readFileSync("data/seed/messages.json", "utf-8")) as {
  messages: { id: string; text: string }[];
};
const hero = messages.find((m) => m.id === "m01-hero-gov");
if (!hero) throw new Error("hero message missing");

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

async function unreadCount(): Promise<number> {
  const res = AlertsResponseSchema.parse(await (await fetch(`${BASE}/api/alerts`)).json());
  if (!res.db) throw new Error("alerts endpoint reports db down");
  return res.unread;
}

// Preflight
const health = (await (await fetch(`${BASE}/api/health`).catch(() => null))?.json().catch(() => null)) as
  | { ok?: boolean; db?: boolean }
  | null;
if (!health?.ok) {
  console.error(`Server not reachable at ${BASE} — run: pnpm dev`);
  process.exit(1);
}
if (!health.db) {
  console.error("Postgres unreachable — run: pnpm db:up && pnpm seed");
  process.exit(1);
}

let unreadBefore = await unreadCount();
const rows: { run: number; postMs: number; verdict: string; unread: number; ok: boolean }[] = [];
let failed = 0;

for (let run = 1; run <= RUNS; run++) {
  const t0 = performance.now();
  const res = ScamCheckResponseSchema.parse(
    await (
      await fetch(`${BASE}/api/scam-check`, {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ text: hero.text, channel: "sms" }),
      })
    ).json(),
  );
  const postMs = Math.round(performance.now() - t0);
  const unreadAfter = await unreadCount();

  const ok =
    res.verdict.risk === "HIGH" &&
    res.persisted &&
    res.checkId !== null &&
    unreadAfter === unreadBefore + 1;
  if (!ok) failed++;
  rows.push({ run, postMs, verdict: res.verdict.risk, unread: unreadAfter, ok });
  unreadBefore = unreadAfter;
  if (run < RUNS) await sleep(SLEEP_MS);
}

console.table(rows);
const firstHit = rows[0]!.postMs;
const steady = rows.slice(1).map((r) => r.postMs).sort((a, b) => a - b);
const p95 = steady[Math.min(Math.floor(steady.length * 0.95), steady.length - 1)];
console.log(
  `latency ms: first-hit=${firstHit} (prewarm evidence) | steady: min=${steady[0]} median=${steady[Math.floor(steady.length / 2)]} p95=${p95} max=${steady.at(-1)}`,
);
if (failed > 0) {
  console.error(`SOAK FAIL: ${failed}/${RUNS} runs failed`);
  process.exit(1);
}
console.log(`SOAK PASS: ${RUNS}/${RUNS} — log this table in docs/DEMO.md`);
