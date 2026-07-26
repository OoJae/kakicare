import type { UrlHeuristics } from "@kakicare/shared";

/**
 * Pure, deterministic URL analysis. Findings feed the ScamShield prompt as
 * analyzer hints. Fixed rule order per URL, first match wins:
 * trusted-suffix → lookalike brand → shortener → suspicious TLD.
 */

export interface UrlFinding {
  url: string;
  hint: "suspicious" | "trusted";
  /** "uh-trusted-suffix" | "uh-lookalike:<token>" | "uh-shortener" | "uh-tld" */
  ruleId: string;
  note: string;
}

const URL_RE = /https?:\/\/([^\s/"'<>]+)[^\s"'<>]*/gi;
/** Bare hosts like go.gov.sg/cdcv (no scheme). */
const BARE_HOST_RE = /(?<![\w@.])((?:[a-z0-9-]+\.)+[a-z]{2,})(\/[^\s"'<>]*)?/gi;

function extractUrls(text: string): { url: string; host: string }[] {
  const seen = new Set<string>();
  const out: { url: string; host: string }[] = [];
  for (const m of text.matchAll(URL_RE)) {
    const host = m[1]!.toLowerCase().replace(/^www\./, "");
    if (!seen.has(host)) {
      seen.add(host);
      out.push({ url: m[0], host });
    }
  }
  for (const m of text.matchAll(BARE_HOST_RE)) {
    const host = m[1]!.toLowerCase().replace(/^www\./, "");
    // skip hosts already captured with scheme, and obvious non-hosts (e.g. "3.2%": no letters in TLD-like part is impossible here; "p.a." filtered by 2+ letter TLD requirement)
    if (!seen.has(host) && host.includes(".")) {
      seen.add(host);
      out.push({ url: m[0], host });
    }
  }
  return out;
}

export function analyzeUrls(text: string, h: UrlHeuristics): UrlFinding[] {
  const findings: UrlFinding[] = [];
  for (const { url, host } of extractUrls(text)) {
    if (h.trusted_suffixes.some((s) => host.endsWith(s))) {
      findings.push({
        url,
        hint: "trusted",
        ruleId: "uh-trusted-suffix",
        note: `${host} is an official ${h.trusted_suffixes.find((s) => host.endsWith(s))} address`,
      });
      continue;
    }
    const brand = h.brand_tokens.find(
      (b) =>
        host.includes(b.token) &&
        !b.official_hosts.some((o) => host === o || host.endsWith(`.${o}`)),
    );
    if (brand) {
      findings.push({
        url,
        hint: "suspicious",
        ruleId: `uh-lookalike:${brand.token}`,
        note: `hostname imitates ${brand.token} but is not ${brand.official_hosts.join("/")}`,
      });
      continue;
    }
    if (h.shortener_hosts.includes(host)) {
      findings.push({
        url,
        hint: "suspicious",
        ruleId: "uh-shortener",
        note: `${host} is a link shortener hiding the real destination`,
      });
      continue;
    }
    const tld = h.suspicious_tlds.find((t) => host.endsWith(t));
    if (tld) {
      findings.push({
        url,
        hint: "suspicious",
        ruleId: "uh-tld",
        note: `${host} uses ${tld}, a domain ending common in scam sites`,
      });
    }
  }
  return findings;
}
