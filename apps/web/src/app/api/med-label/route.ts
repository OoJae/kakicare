import { getOcrClient } from "@kakicare/adapters";
import { parseMedLabel } from "@kakicare/agents";
import type { MedLabelResponse } from "@kakicare/shared";
import { NextResponse } from "next/server";

export const dynamic = "force-dynamic";

const MAX_IMAGE_BYTES = 5 * 1024 * 1024;

/**
 * Flow B step 1: photo → OCR → LLM parse. NO DB writes — the senior confirms
 * on screen first, then /api/medications saves (DECISIONS M2). Senior-facing:
 * every failure is a 200 with a reason the UI maps to friendly copy.
 */
export async function POST(req: Request) {
  const bytes = await req.arrayBuffer();

  const fail = (reason: Extract<MedLabelResponse, { ok: false }>["reason"]) =>
    NextResponse.json({ ok: false, reason } satisfies MedLabelResponse);

  if (bytes.byteLength === 0) return fail("empty_image");
  if (bytes.byteLength > MAX_IMAGE_BYTES) return fail("too_large");

  let lines: string[];
  try {
    ({ lines } = await getOcrClient().extractText(Buffer.from(bytes)));
  } catch (err) {
    console.error("[med-label] OCR failed", err);
    return fail("provider_error");
  }
  if (lines.length === 0) return fail("no_text");

  const parsed = await parseMedLabel(lines);
  if (!parsed) return fail("parse_failed");

  return NextResponse.json({ ok: true, parsed, lines } satisfies MedLabelResponse);
}
