import { CALL_ROLES } from "@kakicare/shared";
import { NextResponse } from "next/server";
import { z } from "zod";
import { callState } from "@/server/call-state";

export const dynamic = "force-dynamic";

const RoleSchema = z.enum(CALL_ROLES);

/** Polled 2-3s by both sides; doubles as the heartbeat (12s GC). */
export async function GET(req: Request) {
  const { searchParams } = new URL(req.url);
  const parsed = RoleSchema.safeParse(searchParams.get("role"));
  if (!parsed.success) {
    return NextResponse.json({ ok: false, error: "invalid role" }, { status: 400 });
  }
  return NextResponse.json({ state: await callState(parsed.data) });
}
