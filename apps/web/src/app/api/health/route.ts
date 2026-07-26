import { NextResponse } from "next/server";

export const dynamic = "force-dynamic";

/**
 * Demo-path canary. `db` stays false-but-not-crashing when Postgres is
 * unreachable so the app always boots. DB ping is wired once @kakicare/db
 * exists (Phase 0 task 6).
 */
export async function GET() {
  return NextResponse.json({ ok: true, db: false });
}
