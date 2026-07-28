import { CallActionRequestSchema } from "@kakicare/shared";
import { NextResponse } from "next/server";
import { callEnd } from "@/server/call-state";

export const dynamic = "force-dynamic";

/** Idempotent — ending an idle call is ok (this is also the e2e reset). */
export async function POST(req: Request) {
  const parsed = CallActionRequestSchema.safeParse(await req.json().catch(() => null));
  if (!parsed.success) {
    return NextResponse.json({ ok: false, error: "invalid body" }, { status: 400 });
  }
  return NextResponse.json(
    await callEnd(parsed.data.role, parsed.data.reason === "declined"),
  );
}
