import { NextResponse } from "next/server";
import { forceCheckinNow } from "@/server/checkin-demo";

export const dynamic = "force-dynamic";

/**
 * DEMO/e2e-only check-in trigger (DECISIONS O6): arms the in-memory pending
 * force; the senior's reply creates the CheckIn row and self-clears it.
 * Hidden entirely (404) unless DEMO_MODE=true.
 */
export async function POST() {
  if (process.env.DEMO_MODE !== "true") {
    return new NextResponse(null, { status: 404 });
  }
  forceCheckinNow();
  return NextResponse.json({ ok: true });
}
