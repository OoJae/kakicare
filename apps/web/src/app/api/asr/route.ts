import { getAsrClient, MOCK_TRANSCRIPTS, type AudioFormat } from "@kakicare/adapters";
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
  // DECISIONS V3 + O5: on-stage determinism. Mock provider + DEMO_MODE →
  // force a canned transcript: hero scam SMS by default; ?hint=checkin forces
  // the check-in reply instead (index 4) so Flow C stays demoable.
  // NEVER forced on a real provider.
  const demoForce =
    process.env.DEMO_MODE === "true" && client.provider === "mock";
  const hint = searchParams.get("hint");
  let audio = Buffer.from(bytes);
  if (demoForce) {
    if (hint === "checkin") {
      console.log("[asr] DEMO_MODE: forcing check-in transcript (mock)");
      // craft a buffer that hash-selects index 4 deterministically? No — the
      // route owns the forcing: return the canned transcript directly.
      const res: AsrResponse = {
        ok: true,
        transcript: MOCK_TRANSCRIPTS[4]!,
        confidence: 0.95,
        lang,
      };
      return NextResponse.json(res);
    }
    console.log("[asr] DEMO_MODE: forcing hero transcript (mock)");
    audio = Buffer.alloc(0);
  }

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
