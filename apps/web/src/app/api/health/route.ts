import { prisma } from "@kakicare/db";
import { NextResponse } from "next/server";

export const dynamic = "force-dynamic";

/**
 * Demo-path canary. `db` is false-but-not-crashing when Postgres is
 * unreachable so the app always boots without Docker.
 */
export async function GET() {
  let db = false;
  try {
    await prisma.$queryRaw`SELECT 1`;
    db = true;
  } catch {
    // deliberately swallowed — health must never 500
  }
  return NextResponse.json({ ok: true, db });
}
