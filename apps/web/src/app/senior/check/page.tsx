import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { z } from "zod";
import { CheckMessageFlow } from "@/components/senior/CheckMessageFlow";
import type { SampleMessage } from "@/components/senior/SamplePicker";
import { getDemoPersona } from "@/server/demo-persona";

export const dynamic = "force-dynamic";

const SamplesSchema = z.object({
  messages: z.array(z.object({ id: z.string(), text: z.string() })),
});

/** DEMO_MODE-only rehearsal samples; null (picker absent) on any failure. */
function loadSamples(): SampleMessage[] | null {
  if (process.env.DEMO_MODE !== "true") return null;
  try {
    let dir = process.cwd();
    for (let i = 0; i < 6; i++) {
      try {
        const raw = readFileSync(join(dir, "data", "seed", "messages.json"), "utf-8");
        return SamplesSchema.parse(JSON.parse(raw)).messages;
      } catch {
        const parent = dirname(dir);
        if (parent === dir) break;
        dir = parent;
      }
    }
    return null;
  } catch {
    return null;
  }
}

export default async function CheckMessagePage({
  searchParams,
}: {
  searchParams: Promise<{ voice?: string }>;
}) {
  const [persona, params] = await Promise.all([getDemoPersona(), searchParams]);
  return (
    <CheckMessageFlow
      lang={persona?.senior.preferredLang ?? "zh"}
      dialectVoiceEnabled={persona?.senior.dialectVoiceEnabled ?? true}
      samples={loadSamples()}
      voiceEmphasis={params.voice === "1"}
    />
  );
}
