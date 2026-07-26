import { describeProviders } from "@kakicare/adapters";
import { NextResponse } from "next/server";

export const dynamic = "force-dynamic";

/** No secrets — provider names only. Used by tests to assert what they ran against. */
export async function GET() {
  return NextResponse.json({ providers: describeProviders() });
}
