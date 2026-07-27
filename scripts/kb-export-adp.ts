/**
 * Phase 3: converts data/scam-kb/ into ADP-ingestable docs and uploads them
 * to the Tencent ADP knowledge base so retrieval provably runs on ADP
 * (guide §8 Track 2). Until ADP access exists this prints the would-be
 * upload manifest — which makes it double as a standalone KB linter:
 *
 *   pnpm tsx scripts/kb-export-adp.ts
 *
 * TODO(verify): ADP KB ingestion API/format once hackathon ADP access is confirmed.
 */
import { readdirSync, readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { KbFileSchema, type ScamPattern, type WhitelistEntry } from "@kakicare/shared";

function findKbDir(): string {
  let dir = process.cwd();
  for (let i = 0; i < 6; i++) {
    try {
      readFileSync(join(dir, "data", "scam-kb", "whitelist.json"));
      return join(dir, "data", "scam-kb");
    } catch {
      const parent = dirname(dir);
      if (parent === dir) break;
      dir = parent;
    }
  }
  throw new Error("data/scam-kb not found");
}

function patternToAdpMarkdown(p: ScamPattern): { docId: string; title: string; markdown: string } {
  const title = `${p.category.replaceAll("_", " ")} — ${p.id}`;
  const markdown = [
    `---\nid: ${p.id}\ncategory: ${p.category}\nseverity: ${p.severity}\n---`,
    `# ${title}`,
    `## Red flags\n${p.red_flags.map((f) => `- ${f}`).join("\n")}`,
    `## Typical shape\n${p.example_shape}`,
    `## The truth\n${p.truth_note}`,
    `## Advice\n${p.advice.map((a) => `- ${a}`).join("\n")}`,
  ].join("\n\n");
  return { docId: p.id, title, markdown };
}

function whitelistToAdpMarkdown(w: WhitelistEntry): { docId: string; title: string; markdown: string } {
  const markdown = [
    `---\nid: ${w.id}\nguidance_risk: ${w.guidance_risk}\n---`,
    `# Legitimate: ${w.label}`,
    `## Sender shape\n${w.sender_shape}`,
    `## Trust signals\n${w.trust_signals.map((s) => `- ${s}`).join("\n")}`,
    `## Typical shape\n${w.example_shape}`,
    `## The truth\n${w.truth_note}`,
  ].join("\n\n");
  return { docId: w.id, title: w.label, markdown };
}

const kbDir = findKbDir();
const files = readdirSync(kbDir).filter((f) => f.endsWith(".json")).sort();

let patternCount = 0;
let whitelistCount = 0;
let heuristicsCount = 0;

for (const file of files) {
  const parsed = KbFileSchema.parse(JSON.parse(readFileSync(join(kbDir, file), "utf-8")));
  switch (parsed.kind) {
    case "patterns":
      for (const p of parsed.patterns) {
        const doc = patternToAdpMarkdown(p);
        console.log(`would upload: ${doc.docId} "${doc.title}" (${doc.markdown.length} chars md)`);
        patternCount++;
      }
      break;
    case "whitelist":
      for (const w of parsed.entries) {
        const doc = whitelistToAdpMarkdown(w);
        console.log(`would upload: ${doc.docId} "${doc.title}" (${doc.markdown.length} chars md)`);
        whitelistCount++;
      }
      break;
    case "url_heuristics":
      console.log(
        `would upload: url-heuristics (${parsed.suspicious_tlds.length} TLDs, ${parsed.shortener_hosts.length} shorteners, ${parsed.brand_tokens.length} brand tokens)`,
      );
      heuristicsCount++;
      break;
  }
}

console.log(
  `\n${patternCount} patterns + ${whitelistCount} whitelist + ${heuristicsCount} heuristics = ${patternCount + whitelistCount + heuristicsCount} docs across ${files.length} files. STUB — ADP upload lands in Phase 3.`,
);
