import { NextResponse } from "next/server";
import { getAlertFeed } from "@/server/alerts";

export const dynamic = "force-dynamic";

/**
 * Polled by the caregiver dashboard every 2s. DB down → 200 with db:false
 * (the client keeps its last good data — the feed never blanks mid-demo).
 */
export async function GET() {
  return NextResponse.json(await getAlertFeed());
}
