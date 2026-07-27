import { afterEach, describe, expect, it, vi } from "vitest";
import { AsrResponseSchema } from "@kakicare/shared";
import { POST } from "../route";

function req(body: BodyInit, lang = "en", contentType = "audio/webm") {
  return new Request(`http://test.local/api/asr?lang=${lang}`, {
    method: "POST",
    headers: { "content-type": contentType },
    body,
  });
}

describe("POST /api/asr", () => {
  afterEach(() => vi.unstubAllEnvs());

  it("tiny buffer → hero transcript (mock <16-byte contract)", async () => {
    const res = await POST(req(new Uint8Array([1, 2, 3, 4])));
    expect(res.status).toBe(200);
    const parsed = AsrResponseSchema.parse(await res.json());
    expect(parsed.ok).toBe(true);
    expect(parsed.transcript).toContain("Singapore Police Force");
  });

  it("DEMO_MODE forces hero transcript for ANY buffer on mock", async () => {
    vi.stubEnv("DEMO_MODE", "true");
    const big = new Uint8Array(4096).map((_, i) => (i * 37) % 256);
    const res = await POST(req(big));
    const parsed = AsrResponseSchema.parse(await res.json());
    expect(parsed.transcript).toContain("Singapore Police Force");
  });

  it("without DEMO_MODE a large buffer hash-selects deterministically", async () => {
    vi.stubEnv("DEMO_MODE", "false");
    const big = new Uint8Array(4096).map((_, i) => (i * 37) % 256);
    const a = AsrResponseSchema.parse(await (await POST(req(big))).json());
    const b = AsrResponseSchema.parse(await (await POST(req(big))).json());
    expect(a.transcript).toBe(b.transcript);
  });

  it("bad lang → 400", async () => {
    const res = await POST(req(new Uint8Array([1]), "fr"));
    expect(res.status).toBe(400);
  });

  it("oversized body → 413", async () => {
    const res = await POST(req(new Uint8Array(3 * 1024 * 1024)));
    expect(res.status).toBe(413);
  });
});
