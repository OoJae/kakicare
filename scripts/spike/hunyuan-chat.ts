/**
 * Day-1 spike: one real Hunyuan chat call via the OpenAI-compatible endpoint.
 *   pnpm tsx scripts/spike/hunyuan-chat.ts
 *
 * TODO(verify): exact host + current model names against the console
 * (assumed: api.hunyuan.cloud.tencent.com, model hunyuan-turbos).
 */
import { requireEnv } from "./_tc-common";

const env = requireEnv("TENCENT_HUNYUAN_API_KEY");
const HOST = "https://api.hunyuan.cloud.tencent.com/v1/chat/completions";
const MODEL = "hunyuan-turbos";

const started = Date.now();
const res = await fetch(HOST, {
  method: "POST",
  headers: {
    Authorization: `Bearer ${env.TENCENT_HUNYUAN_API_KEY}`,
    "Content-Type": "application/json",
  },
  body: JSON.stringify({
    model: MODEL,
    temperature: 0,
    messages: [
      { role: "system", content: "Reply with exactly: KAKICARE-OK" },
      { role: "user", content: "ping" },
    ],
  }),
});
const latencyMs = Date.now() - started;
const json = (await res.json()) as {
  choices?: { message?: { content?: string } }[];
  error?: unknown;
};
console.log(`[hunyuan] HTTP ${res.status} in ${latencyMs}ms (model=${MODEL})`);
if (!res.ok || json.error) {
  console.error(JSON.stringify(json, null, 2));
  process.exit(1);
}
console.log("reply:", json.choices?.[0]?.message?.content);
console.log("→ record this latency in docs/DECISIONS.md");
