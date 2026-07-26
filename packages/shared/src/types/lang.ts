export const LANGS = ["en", "zh", "hokkien"] as const;
export type Lang = (typeof LANGS)[number];

/** Languages the ASR/TTS pipeline actually processes; Hokkien is phrase-bank only (guide §6). */
export const SPOKEN_LANGS = ["en", "zh"] as const;
export type SpokenLang = (typeof SPOKEN_LANGS)[number];
