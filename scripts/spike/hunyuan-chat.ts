/**
 * Spike: one real Hunyuan chat call via TokenHub's OpenAI-compatible endpoint.
 *   pnpm tsx scripts/spike/hunyuan-chat.ts
 *
 * URL and model come from the adapter so the spike and prod code can never
 * drift. The key must come from the international TokenHub console.
 */
import { HUNYUAN_CHAT_URL, HUNYUAN_DEFAULT_MODEL } from "@kakicare/adapters";
import { requireEnv } from "./_tc-common";

const env = requireEnv("TENCENT_HUNYUAN_API_KEY");

const started = Date.now();
const res = await fetch(HUNYUAN_CHAT_URL, {
  method: "POST",
  headers: {
    Authorization: `Bearer ${env.TENCENT_HUNYUAN_API_KEY}`,
    "Content-Type": "application/json",
  },
  body: JSON.stringify({
    model: HUNYUAN_DEFAULT_MODEL,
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
console.log(`[hunyuan] HTTP ${res.status} in ${latencyMs}ms (model=${HUNYUAN_DEFAULT_MODEL})`);
if (!res.ok || json.error) {
  console.error(JSON.stringify(json, null, 2));
  process.exit(1);
}
console.log("reply:", json.choices?.[0]?.message?.content);
console.log("→ record this latency in docs/DECISIONS.md");
