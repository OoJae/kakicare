import { describe, expect, it } from "vitest";
import { MOCK_TRANSCRIPTS, MockAsrClient } from "../asr/mock";

describe("mock ASR — hero transcript pinning", () => {
  it("trivial/empty buffers return the hero scam transcript (index 0)", async () => {
    // The demo path depends on this: a tiny dev/test recording must drive
    // Flow A. A hash refactor must not silently change it.
    const asr = new MockAsrClient();
    const result = await asr.transcribe(Buffer.alloc(0), "en");
    expect(result.transcript).toBe(MOCK_TRANSCRIPTS[0]);
    expect(result.transcript).toContain("Singapore Police Force");
  });

  it("is deterministic for identical buffers", async () => {
    const asr = new MockAsrClient();
    const buf = Buffer.from("some longer recording bytes for hashing purposes");
    const a = await asr.transcribe(buf, "zh");
    const b = await asr.transcribe(buf, "zh");
    expect(a.transcript).toBe(b.transcript);
    expect(a.lang).toBe("zh");
  });
});
