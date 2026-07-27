import { loadPhraseBank } from "@kakicare/adapters";
import { NextResponse } from "next/server";

export const dynamic = "force-dynamic";

/**
 * Resolves a Hokkien phrase id to its public audio file (302) so clients
 * never need the manifest. Unknown id → 404.
 */
export async function GET(
  req: Request,
  ctx: { params: Promise<{ id: string }> },
) {
  const { id } = await ctx.params;
  try {
    const url = loadPhraseBank().url(id);
    return NextResponse.redirect(new URL(url, req.url), 302);
  } catch {
    return new NextResponse(null, { status: 404 });
  }
}
