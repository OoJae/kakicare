import { describe, expect, it } from "vitest";
import { GET } from "../route";

describe("GET /api/tts", () => {
  it("mock provider → 302 to placeholder wav", async () => {
    const res = await GET(
      new Request("http://test.local/api/tts?text=%E4%BD%A0%E5%A5%BD&lang=zh"),
    );
    expect(res.status).toBe(302);
    expect(res.headers.get("location")).toContain("/mock/tts-placeholder.wav");
  });

  it("missing text → 400", async () => {
    const res = await GET(new Request("http://test.local/api/tts?lang=zh"));
    expect(res.status).toBe(400);
  });

  it("bad lang → 400", async () => {
    const res = await GET(new Request("http://test.local/api/tts?text=hi&lang=xx"));
    expect(res.status).toBe(400);
  });
});
