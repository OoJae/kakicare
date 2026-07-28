/**
 * One command restores the exact demo state (guide §5.2). Run before every
 * rehearsal and before going on stage.
 *
 *   pnpm demo:reset            # anchor = now
 *   SEED_NOW=... pnpm demo:reset
 */
import { prisma, seed } from "@kakicare/db";

try {
  process.loadEnvFile(".env");
} catch {
  /* .env optional (prod uses real env) */
}

// Safety guard (Phase 4): seed() truncates EVERY table. A production reset
// must be an explicit demo deployment, never an accident.
if (process.env.NODE_ENV === "production" && process.env.DEMO_MODE !== "true") {
  console.error(
    "[demo:reset] REFUSING: NODE_ENV=production without DEMO_MODE=true — " +
      "this command truncates every table. Set DEMO_MODE=true only on demo deployments.",
  );
  process.exit(1);
}
const dbHost = (() => {
  try {
    return new URL(process.env.DATABASE_URL ?? "").host;
  } catch {
    return "?";
  }
})();
console.log(`[demo:reset] target DB host: ${dbHost}`);

await seed();
console.log("[demo:reset] done — demo state restored.");
await prisma.$disconnect();
