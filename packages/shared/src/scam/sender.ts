/**
 * Extract a blocklistable sender pattern from pasted message text.
 * Priority: +65 phone → bare SG mobile (word-bounded so reference codes like
 * "SPF-2026-08814" never match) → first URL host → null (skip gracefully).
 */

const INTL_PHONE_RE = /\+65[\s-]?(\d{4})[\s-]?(\d{4})/;
// SG mobiles start 8/9 only — 6xxx are landlines (e.g. clinic reschedule numbers)
const BARE_MOBILE_RE = /(?<![\d-])([89]\d{3})[\s-]?(\d{4})(?![\d-])/;
const URL_HOST_RE = /https?:\/\/([^\s/"'<>]+)/i;

export function extractSenderPattern(text: string): string | null {
  const intl = INTL_PHONE_RE.exec(text);
  if (intl) return `+65 ${intl[1]} ${intl[2]}`;

  const bare = BARE_MOBILE_RE.exec(text);
  if (bare) return `${bare[1]} ${bare[2]}`;

  const url = URL_HOST_RE.exec(text);
  if (url) return url[1]!.toLowerCase().replace(/^www\./, "");

  return null;
}
