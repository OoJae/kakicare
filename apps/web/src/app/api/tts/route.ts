import { getTtsClient } from "@kakicare/adapters";
import { TtsQuerySchema } from "@kakicare/shared";
import { NextResponse } from "next/server";

export const dynamic = "force-dynamic";

/**
 * GET so the URL is directly usable as <audio src>. Mock provider → 302 to
 * its static placeholder. Real provider failure → 502 (never a fake-success
 * redirect — DECISIONS V4); the client treats TTS as non-fatal.
 */
export async function GET(req: Request) {
  const { searchParams } = new URL(req.url);
  const parsed = TtsQuerySchema.safeParse({
    text: searchParams.get("text"),
    lang: searchParams.get("lang"),
    voice: searchParams.get("voice") ?? undefined,
  });
  if (!parsed.success) {
    return NextResponse.json({ ok: false, error: "invalid query" }, { status: 400 });
  }
  const { text, lang, voice } = parsed.data;

  try {
    const result = await getTtsClient().synthesize(text, lang, voice);
    if (result.audioBuffer) {
      return new NextResponse(new Uint8Array(result.audioBuffer), {
        headers: {
          "content-type": result.mime,
          "cache-control": "private, max-age=3600",
          "x-kaki-tts-cached": String(result.cached),
        },
      });
    }
    if (result.audioUrl) {
      return NextResponse.redirect(new URL(result.audioUrl, req.url), 302);
    }
    return new NextResponse(null, { status: 502 });
  } catch (err) {
    console.error("[tts] synthesis failed", err);
    return new NextResponse(null, { status: 502 });
  }
}
