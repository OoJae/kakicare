import type { SpokenLang } from "@kakicare/shared";
import { fnv1a } from "../hash";
import { LruCache } from "./cache";
import type { TtsClient, TtsResult } from "./types";

const MAX_ENTRIES = 64;
const MAX_BYTES = 10 * 1024 * 1024;

/**
 * Caching decorator — applied only around the real Tencent client in the
 * factory (the mock returns a static URL; caching it would just swallow its
 * narration logs). Repeated phrases (verdict banners, reminders) become
 * zero-latency (guide §9 Phase 2 "audio caching for repeated phrases").
 */
export class CachingTtsClient implements TtsClient {
  readonly provider: TtsClient["provider"];
  private readonly cache = new LruCache<TtsResult>(
    MAX_ENTRIES,
    MAX_BYTES,
    (r) => r.audioBuffer?.byteLength ?? 0,
  );

  constructor(private readonly inner: TtsClient) {
    this.provider = inner.provider;
  }

  async synthesize(
    text: string,
    lang: SpokenLang,
    voice?: string,
  ): Promise<TtsResult> {
    const key = `${this.provider}|${voice ?? "default"}|${lang}|${fnv1a(Buffer.from(text))}:${text.length}`;
    const hit = this.cache.get(key);
    if (hit) return { ...hit, cached: true };
    const result = await this.inner.synthesize(text, lang, voice);
    this.cache.set(key, result);
    return result;
  }
}
