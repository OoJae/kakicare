/**
 * Zod gate for seed/eval message files — run before any externally-authored
 * set (e.g. the WorkBuddy adversarial set) enters data/seed/.
 *
 *   pnpm tsx scripts/validate-seed-messages.ts data/seed/messages.json data/seed/adversarial.json
 *
 * Validates each file against SeedMessageFileSchema and asserts id uniqueness
 * ACROSS all files passed (the eval sets must never collide). Exit 1 on any
 * failure.
 */
import { readFileSync } from "node:fs";
import { SeedMessageFileSchema } from "@kakicare/shared";

const files = process.argv.slice(2);
if (files.length === 0) {
  console.error("usage: pnpm tsx scripts/validate-seed-messages.ts <file.json...>");
  process.exit(1);
}

let failed = false;
const seenIds = new Map<string, string>();

for (const file of files) {
  let raw: unknown;
  try {
    raw = JSON.parse(readFileSync(file, "utf-8"));
  } catch (err) {
    console.error(`✗ ${file}: unreadable/unparseable — ${(err as Error).message}`);
    failed = true;
    continue;
  }
  const parsed = SeedMessageFileSchema.safeParse(raw);
  if (!parsed.success) {
    console.error(`✗ ${file}:`);
    for (const issue of parsed.error.issues) {
      console.error(`    ${issue.path.join(".") || "(root)"}: ${issue.message}`);
    }
    failed = true;
    continue;
  }
  for (const m of parsed.data.messages) {
    const prior = seenIds.get(m.id);
    if (prior) {
      console.error(`✗ duplicate id "${m.id}" in ${file} (already in ${prior})`);
      failed = true;
    }
    seenIds.set(m.id, file);
  }
  console.log(`✓ ${file}: ${parsed.data.messages.length} messages valid`);
}

process.exit(failed ? 1 : 0);
