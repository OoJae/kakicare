/**
 * Phase 3: converts data/scam-kb/*.json into ADP-ingestable docs and uploads
 * them to the Tencent ADP knowledge base, so retrieval provably runs on ADP
 * (guide §8 Track 2).
 *
 * TODO(verify): ADP KB ingestion API/format once hackathon ADP access is
 * confirmed. Until then this prints what it WOULD upload.
 */
import { readFileSync, readdirSync } from "node:fs";
import { join } from "node:path";

const KB_DIR = join("data", "scam-kb");
const files = readdirSync(KB_DIR).filter((f) => f.endsWith(".json"));

console.log(`[kb-export-adp] ${files.length} KB file(s) found in ${KB_DIR}:`);
for (const file of files) {
  const raw = JSON.parse(readFileSync(join(KB_DIR, file), "utf-8")) as {
    id?: string;
    category?: string;
  };
  console.log(`  - ${file} (id=${raw.id ?? "?"}, category=${raw.category ?? "?"})`);
}
console.log("[kb-export-adp] STUB — ADP upload lands in Phase 3.");
