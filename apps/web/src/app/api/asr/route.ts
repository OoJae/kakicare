import { getAsrClient, type AudioFormat } from "@kakicare/adapters";
import { SPOKEN_LANGS, type AsrResponse } from "@kakicare/shared";
import { NextResponse } from "next/server";
import { z } from "zod";

export const dynamic = "force-dynamic";

const MAX_AUDIO_BYTES = 2 * 1024 * 1024;

const LangSchema = z.enum(SPOKEN_LANGS);

function formatFromContentType(contentType: string | null): AudioFormat {
  const ct = contentType ?? "";
  if (/mp4|m4a|aac/.test(ct)) return "mp4";
  if (ct.includes("wav")) return "wav";
  if (ct.includes("mp3") || ct.includes("mpeg")) return "mp3";
  return "webm";
}

/**
 * One-shot transcription for the push-to-talk flow. Senior-facing: provider
 * failure → 200 { ok:false } (client shows the friendly "didn't catch" retry),
 * never 500. 400/413 only for malformed/oversized transport our UI prevents.
 */
export async function POST(req: Request) {
  const { searchParams } = new URL(req.url);
  const langParsed = LangSchema.safeParse(searchParams.get("lang"));
  if (!langParsed.success) {
    return NextResponse.json({ ok: false, error: "invalid lang" }, { status: 400 });
  }
  const lang = langParsed.data;

  const bytes = await req.arrayBuffer();
  if (bytes.byteLength === 0) {
    return NextResponse.json({ ok: false, error: "empty audio" }, { status: 400 });
  }
  if (bytes.byteLength > MAX_AUDIO_BYTES) {
    return NextResponse.json({ ok: false, error: "audio too large" }, { status: 413 });
  }

  const client = getAsrClient();
  // DECISIONS V3: on-stage determinism. Mock provider + DEMO_MODE → transcribe
  // an empty buffer, which fires the pinned <16-byte → hero-transcript contract.
  // NEVER forced on a real provider.
  const demoForce =
    process.env.DEMO_MODE === "true" && client.provider === "mock";
  if (demoForce) console.log("[asr] DEMO_MODE: forcing hero transcript (mock)");
  const audio = demoForce ? Buffer.alloc(0) : Buffer.from(bytes);

  try {
    const result = await client.transcribe(audio, lang, {
      format: formatFromContentType(req.headers.get("content-type")),
    });
    const res: AsrResponse = {
      ok: result.transcript.trim().length > 0,
      transcript: result.transcript,
      confidence: result.confidence,
      lang: result.lang,
    };
    return NextResponse.json(res);
  } catch (err) {
    console.error("[asr] transcription failed", err);
    const res: AsrResponse = { ok: false, transcript: "", confidence: 0, lang };
    return NextResponse.json(res);
  }
}
