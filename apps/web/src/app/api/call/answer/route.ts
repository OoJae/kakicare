import { CallActionRequestSchema } from "@kakicare/shared";
import { NextResponse } from "next/server";
import { callAnswer } from "@/server/call-state";

export const dynamic = "force-dynamic";

export async function POST(req: Request) {
  const parsed = CallActionRequestSchema.safeParse(await req.json().catch(() => null));
  if (!parsed.success) {
    return NextResponse.json({ ok: false, error: "invalid body" }, { status: 400 });
  }
  return NextResponse.json(await callAnswer(parsed.data.role));
}
