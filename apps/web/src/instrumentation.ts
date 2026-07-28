/**
 * Runs once per server boot: announce providers (principle 2) + prewarm the
 * demo path (Phase 4 latency — the first on-stage scam check must not pay
 * KB-load/index/few-shot/pool-open costs). Every warm step is non-fatal:
 * a down DB at boot must never crash the server.
 */
export async function register() {
  if (process.env.NEXT_RUNTIME === "nodejs") {
    const { logProviders, loadPhraseBank } = await import("@kakicare/adapters");
    logProviders("web");
    try {
      const { warmScamShield } = await import("@kakicare/agents");
      warmScamShield();
      console.log("[prewarm] scam KB + few-shots ready");
    } catch (err) {
      console.warn("[prewarm] scamshield warm failed (non-fatal)", err);
    }
    try {
      loadPhraseBank();
      console.log("[prewarm] phrase bank ready");
    } catch (err) {
      console.warn("[prewarm] phrase bank warm failed (non-fatal)", err);
    }
    try {
      const { prisma } = await import("@kakicare/db");
      await prisma.$queryRaw`SELECT 1`;
      console.log("[prewarm] db pool open");
    } catch {
      console.warn("[prewarm] db unreachable at boot (non-fatal — health will report)");
    }
    // TODO(flip): TTS_PROVIDER=tencent → pre-seed the TTS cache with the
    // known phrase set (verdict banners + reminder templates).
  }
}
