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

await seed();
console.log("[demo:reset] done — demo state restored.");
await prisma.$disconnect();
