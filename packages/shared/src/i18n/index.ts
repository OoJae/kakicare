import type { Lang } from "../types/lang";
import { en } from "./en";
import { hokkien } from "./hokkien";
import type { I18nKey } from "./keys";
import { zh } from "./zh";

export { en, zh, hokkien };
export type { I18nKey };

/**
 * Render a UI string in the senior's language.
 * hokkien → zh fallback for missing keys (on-screen Hokkien is partial by design).
 */
export function t(lang: Lang, key: I18nKey): string {
  if (lang === "en") return en[key];
  if (lang === "zh") return zh[key];
  return (hokkien as Partial<Record<I18nKey, string>>)[key] ?? zh[key];
}
