import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { ProviderNotConfiguredError } from "../errors";
import { HunyuanLlmClient } from "../llm/hunyuan";
import type { ChatMessage } from "../llm/types";
import { TencentApiError } from "../tencent/tc3";

const URL = "https://tokenhub-intl.tencentcloudmaas.com/v1/chat/completions";
const SCHEMA = { type: "object", properties: { risk: { type: "string" } } };
const USER: ChatMessage = { role: "user", content: "<message>hi</message>" };

const fetchMock = vi.fn<typeof fetch>();

function reply(content: string | null, model = "hy4"): Response {
  return Response.json({ model, choices: [{ message: { role: "assistant", content } }] });
}

function sentBody(): { model: string; temperature?: number; messages: ChatMessage[] } {
  return JSON.parse(String(fetchMock.mock.calls[0]?.[1]?.body));
}

beforeEach(() => {
  vi.stubEnv("TENCENT_HUNYUAN_API_KEY", "sk-test");
  vi.stubGlobal("fetch", fetchMock);
});

afterEach(() => {
  fetchMock.mockReset();
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
});

describe("HunyuanLlmClient request", () => {
  it("posts to TokenHub with the bearer key, hy4, messages and temperature", async () => {
    fetchMock.mockResolvedValue(reply("hello"));
    await new HunyuanLlmClient().chat([USER], { temperature: 0 });

    const [url, init] = fetchMock.mock.calls[0] ?? [];
    expect(url).toBe(URL);
    expect(init?.method).toBe("POST");
    expect(new Headers(init?.headers).get("authorization")).toBe("Bearer sk-test");
    expect(sentBody()).toStrictEqual({ model: "hy4", temperature: 0, messages: [USER] });
  });

  it("honours a model override", async () => {
    fetchMock.mockResolvedValue(reply("hello", "hy4-flash"));
    const result = await new HunyuanLlmClient().chat([USER], { model: "hy4-flash" });
    expect(sentBody().model).toBe("hy4-flash");
    expect(result.model).toBe("hy4-flash");
  });

  it("appends the schema to the existing system prompt", async () => {
    fetchMock.mockResolvedValue(reply("{}"));
    const messages: ChatMessage[] = [{ role: "system", content: "You are ScamShield." }, USER];
    await new HunyuanLlmClient().chat(messages, { jsonSchema: SCHEMA });

    const sent = sentBody().messages;
    expect(sent).toHaveLength(2);
    expect(sent[0]?.content).toMatch(/^You are ScamShield\./);
    expect(sent[0]?.content).toContain("JSON value only");
    expect(sent[0]?.content).toContain(JSON.stringify(SCHEMA));
    expect(sent[1]).toStrictEqual(USER);
    // the caller's array is reused across calls (few-shot cache) — never mutate it
    expect(messages[0]?.content).toBe("You are ScamShield.");
  });

  it("adds a system prompt for the schema when there is none", async () => {
    fetchMock.mockResolvedValue(reply("{}"));
    await new HunyuanLlmClient().chat([USER], { jsonSchema: SCHEMA });
    expect(sentBody().messages.map((m) => m.role)).toStrictEqual(["system", "user"]);
  });
});

describe("HunyuanLlmClient result", () => {
  it("returns content, model and latencyMs, with no parsed value for plain chat", async () => {
    fetchMock.mockResolvedValue(reply('{"a":1}'));
    const result = await new HunyuanLlmClient().chat([USER]);
    expect(result).toMatchObject({ content: '{"a":1}', model: "hy4" });
    expect(result.latencyMs).toBeGreaterThanOrEqual(0);
    expect(result.parsed).toBeUndefined();
  });

  it.each([
    ["bare JSON", '{"risk":"HIGH"}'],
    ["fenced JSON", '```json\n{"risk":"HIGH"}\n```'],
  ])("returns %s as parsed", async (_name, content) => {
    fetchMock.mockResolvedValue(reply(content));
    const result = await new HunyuanLlmClient().chat([USER], { jsonSchema: SCHEMA });
    expect(result.parsed).toStrictEqual({ risk: "HIGH" });
    expect(result.content).toBe(content);
  });

  it("leaves parsed undefined when the reply is not JSON", async () => {
    fetchMock.mockResolvedValue(reply("Sorry, I cannot do that."));
    const result = await new HunyuanLlmClient().chat([USER], { jsonSchema: SCHEMA });
    expect(result.parsed).toBeUndefined();
  });
});

describe("HunyuanLlmClient failures", () => {
  it("throws on a missing key without calling the network", async () => {
    vi.stubEnv("TENCENT_HUNYUAN_API_KEY", "");
    await expect(new HunyuanLlmClient().chat([USER])).rejects.toThrow(ProviderNotConfiguredError);
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("throws TokenHub's code and message on an HTTP error, never the key", async () => {
    fetchMock.mockImplementation(async () =>
      Response.json(
        { error: { code: "401002", message: "Invalid API key", request_id: "req-1" } },
        { status: 401 },
      ),
    );
    const err = await new HunyuanLlmClient().chat([USER]).catch((e: unknown) => e);
    expect(err).toBeInstanceOf(TencentApiError);
    expect(err).toMatchObject({
      message: "HTTP 401 (401002): Invalid API key",
      requestId: "req-1",
    });
    expect(String(err)).not.toContain("sk-test");
  });

  it("throws on a non-JSON HTTP error", async () => {
    fetchMock.mockResolvedValue(new Response("Bad Gateway", { status: 502 }));
    await expect(new HunyuanLlmClient().chat([USER])).rejects.toThrow("HTTP 502: Bad Gateway");
  });

  it("throws when the request times out", async () => {
    fetchMock.mockImplementation(
      (_url, init) =>
        new Promise((_resolve, reject) => {
          init?.signal?.addEventListener("abort", () => reject(init.signal?.reason));
        }),
    );
    await expect(new HunyuanLlmClient(5).chat([USER])).rejects.toThrow("timed out after 5ms");
  });

  it.each([
    ["null", null],
    ["blank", "  \n"],
  ])("throws on a %s reply", async (_name, content) => {
    fetchMock.mockResolvedValue(reply(content));
    await expect(new HunyuanLlmClient().chat([USER])).rejects.toThrow("empty reply");
  });

  it("throws on an unexpected response shape", async () => {
    fetchMock.mockResolvedValue(Response.json({ choices: [] }));
    await expect(new HunyuanLlmClient().chat([USER])).rejects.toThrow("unexpected response shape");
  });
});
