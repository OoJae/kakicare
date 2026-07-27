import { afterEach, describe, expect, it, vi } from "vitest";
import { ProviderNotConfiguredError } from "../errors";
import { buildTc3Request } from "../tencent/tc3";
import { TencentAsrClient } from "../asr/tencent";
import { TencentOcrClient } from "../ocr/tencent";
import { TencentTtsClient } from "../tts/tencent";
import { LruCache } from "../tts/cache";
import { CachingTtsClient } from "../tts/caching";
import type { TtsClient, TtsResult } from "../tts/types";

describe("buildTc3Request — deterministic shape", () => {
  it("produces stable auth headers for a pinned timestamp", () => {
    const built = buildTc3Request(
      {
        service: "asr",
        action: "SentenceRecognition",
        version: "2019-06-14",
        region: "ap-singapore",
        payload: { A: 1 },
        secretId: "AKIDtest",
        secretKey: "secrettest",
      },
      1_790_000_000,
    );
    expect(built.url).toBe("https://asr.tencentcloudapi.com");
    expect(built.headers["X-TC-Timestamp"]).toBe("1790000000");
    expect(built.headers.Authorization).toMatch(
      /^TC3-HMAC-SHA256 Credential=AKIDtest\/\d{4}-\d{2}-\d{2}\/asr\/tc3_request, SignedHeaders=content-type;host, Signature=[0-9a-f]{64}$/,
    );
    // determinism
    expect(buildTc3Request({ service: "asr", action: "SentenceRecognition", version: "2019-06-14", region: "ap-singapore", payload: { A: 1 }, secretId: "AKIDtest", secretKey: "secrettest" }, 1_790_000_000)).toStrictEqual(built);
  });
});

describe("real clients require creds at construction (no network)", () => {
  afterEach(() => vi.unstubAllEnvs());

  it.each([
    ["asr", () => new TencentAsrClient()],
    ["tts", () => new TencentTtsClient()],
    ["ocr", () => new TencentOcrClient()],
  ])("%s throws ProviderNotConfiguredError without keys", (_name, construct) => {
    vi.stubEnv("TENCENT_SECRET_ID", "");
    vi.stubEnv("TENCENT_SECRET_KEY", "");
    expect(construct).toThrow(ProviderNotConfiguredError);
  });
});

describe("LruCache", () => {
  it("evicts oldest past entry cap; get refreshes recency", () => {
    const cache = new LruCache<string>(2, 1_000_000, (v) => v.length);
    cache.set("a", "1");
    cache.set("b", "2");
    cache.get("a"); // refresh a
    cache.set("c", "3"); // evicts b
    expect(cache.get("b")).toBeUndefined();
    expect(cache.get("a")).toBe("1");
    expect(cache.get("c")).toBe("3");
  });

  it("evicts on byte cap", () => {
    const cache = new LruCache<string>(10, 5, (v) => v.length);
    cache.set("a", "12345");
    cache.set("b", "1");
    expect(cache.get("a")).toBeUndefined();
    expect(cache.get("b")).toBe("1");
  });
});

describe("CachingTtsClient", () => {
  function fakeInner(): { client: TtsClient; calls: () => number } {
    let n = 0;
    const client: TtsClient = {
      provider: "tencent",
      async synthesize(): Promise<TtsResult> {
        n++;
        return { audioBuffer: Buffer.from("audio"), mime: "audio/mpeg", cached: false };
      },
    };
    return { client, calls: () => n };
  }

  it("second identical call is a cache hit (inner called once)", async () => {
    const { client, calls } = fakeInner();
    const caching = new CachingTtsClient(client);
    const first = await caching.synthesize("你好", "zh");
    const second = await caching.synthesize("你好", "zh");
    expect(first.cached).toBe(false);
    expect(second.cached).toBe(true);
    expect(calls()).toBe(1);
  });

  it("distinct lang/voice are distinct keys", async () => {
    const { client, calls } = fakeInner();
    const caching = new CachingTtsClient(client);
    await caching.synthesize("hello", "en");
    await caching.synthesize("hello", "zh");
    await caching.synthesize("hello", "en", "101002");
    expect(calls()).toBe(3);
  });
});
