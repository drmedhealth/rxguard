import { collect, jsonResponse, streamResponse } from "@/test/fixtures";
import { afterEach, describe, expect, it, vi } from "vitest";
import { z } from "zod";
import { createProvider } from "./index";

const schema = z.object({ drug: z.string() });
const user = [{ role: "user" as const, content: "Read the label" }];
const image = [{ mediaType: "image/jpeg" as const, base64: "IMG" }];

function stubFetch(...responses: Response[]) {
  const mock = vi.fn();
  for (const r of responses) mock.mockResolvedValueOnce(r);
  vi.stubGlobal("fetch", mock);
  return mock;
}

function body(mock: ReturnType<typeof vi.fn>, call = 0): Record<string, unknown> {
  const init = (mock.mock.calls[call] as [string, RequestInit])[1];
  return JSON.parse(String(init.body)) as Record<string, unknown>;
}

afterEach(() => vi.unstubAllGlobals());

describe("OpenAI adapter", () => {
  const openai = () => createProvider({ provider: "openai", apiKey: "sk-o", model: "gpt-5-mini" });

  it("uses strict json_schema and sends images as data URLs", async () => {
    const mock = stubFetch(
      jsonResponse({
        choices: [{ finish_reason: "stop", message: { content: '{"drug":"Aspirin"}' } }],
      }),
    );
    await expect(openai().generateJSON(schema, user, image)).resolves.toEqual({ drug: "Aspirin" });
    const [url, init] = mock.mock.calls[0] as [string, RequestInit];
    expect(url).toBe("https://api.openai.com/v1/chat/completions");
    expect((init.headers as Record<string, string>).Authorization).toBe("Bearer sk-o");
    const b = body(mock);
    expect(b.response_format).toMatchObject({ type: "json_schema", json_schema: { strict: true } });
    expect(b).not.toHaveProperty("temperature");
    expect(JSON.stringify(b.messages)).toContain("data:image/jpeg;base64,IMG");
  });

  it("repairs invalid output once using validation feedback", async () => {
    const mock = stubFetch(
      jsonResponse({ choices: [{ message: { content: '{"medicine": 1}' } }] }),
      jsonResponse({ choices: [{ message: { content: '{"drug":"Fixed"}' } }] }),
    );
    await expect(openai().generateJSON(schema, user)).resolves.toEqual({ drug: "Fixed" });
    const retry = body(mock, 1).messages as Array<{ role: string; content: string }>;
    expect(retry.at(-1)?.content).toContain("did not match the required JSON schema");
    expect(retry.at(-2)?.role).toBe("assistant");
  });

  it("gives up after one failed repair", async () => {
    stubFetch(
      jsonResponse({ choices: [{ message: { content: "nope" } }] }),
      jsonResponse({ choices: [{ message: { content: "still nope" } }] }),
    );
    await expect(openai().generateJSON(schema, user)).rejects.toMatchObject({
      kind: "invalid_output",
    });
  });

  it("maps 401 to an auth error with a hint", async () => {
    stubFetch(jsonResponse({ error: { message: "Incorrect API key" } }, 401));
    await expect(openai().generateJSON(schema, user)).rejects.toMatchObject({ kind: "auth" });
  });

  it("surfaces refusals", async () => {
    stubFetch(jsonResponse({ choices: [{ message: { content: null, refusal: "I can't help" } }] }));
    await expect(openai().generateJSON(schema, user)).rejects.toMatchObject({ kind: "refusal" });
  });

  it("streams SSE deltas", async () => {
    stubFetch(
      streamResponse([
        'data: {"choices":[{"delta":{"content":"Gen"}}]}\n\n',
        'data: {"choices":[{"delta":{"content":"eric"}}]}\n\ndata: [DONE]\n\n',
      ]),
    );
    await expect(collect(openai().streamText(user))).resolves.toBe("Generic");
  });
});

describe("OpenRouter adapter", () => {
  it("targets the OpenAI-compatible endpoint with attribution headers", async () => {
    const mock = stubFetch(jsonResponse({ choices: [{ message: { content: '{"drug":"x"}' } }] }));
    await createProvider({
      provider: "openrouter",
      apiKey: "sk-or",
      model: "openai/gpt-5-mini",
    }).generateJSON(schema, user);
    const [url, init] = mock.mock.calls[0] as [string, RequestInit];
    expect(url).toBe("https://openrouter.ai/api/v1/chat/completions");
    expect((init.headers as Record<string, string>)["X-Title"]).toBe("RxGuard");
  });
});

describe("Gemini adapter", () => {
  const gemini = () =>
    createProvider({ provider: "gemini", apiKey: "AIza", model: "gemini-2.5-flash" });

  it("sends system instructions, inline images and a JSON schema", async () => {
    const mock = stubFetch(
      jsonResponse({ candidates: [{ content: { parts: [{ text: '{"drug":"Omeprazole"}' }] } }] }),
    );
    await expect(
      gemini().generateJSON(schema, [{ role: "system", content: "Rules" }, ...user], image),
    ).resolves.toEqual({ drug: "Omeprazole" });
    const [url, init] = mock.mock.calls[0] as [string, RequestInit];
    expect(url).toContain("/models/gemini-2.5-flash:generateContent");
    expect((init.headers as Record<string, string>)["x-goog-api-key"]).toBe("AIza");
    const b = body(mock);
    expect(b.systemInstruction).toEqual({ parts: [{ text: "Rules" }] });
    expect(b.generationConfig).toMatchObject({ responseMimeType: "application/json" });
    expect(JSON.stringify(b.contents)).toContain('"inlineData"');
  });

  it("treats safety blocks as refusals", async () => {
    stubFetch(jsonResponse({ promptFeedback: { blockReason: "SAFETY" } }));
    await expect(gemini().generateJSON(schema, user)).rejects.toMatchObject({ kind: "refusal" });
  });

  it("maps 429 to a rate-limit error", async () => {
    vi.useFakeTimers();
    try {
      stubFetch(jsonResponse({}, 429), jsonResponse({}, 429), jsonResponse({}, 429));
      const pending = expect(gemini().generateJSON(schema, user)).rejects.toMatchObject({
        kind: "rate_limit",
      });
      await vi.runAllTimersAsync();
      await pending;
    } finally {
      vi.useRealTimers();
    }
  });
});

describe("Ollama adapter", () => {
  const ollama = () =>
    createProvider({
      provider: "ollama",
      apiKey: "",
      model: "llama3.2-vision",
      baseUrl: "http://localhost:11434/",
    });

  it("posts to /api/chat with a format schema and raw base64 images", async () => {
    const mock = stubFetch(
      jsonResponse({ message: { content: '{"drug":"Metformin"}' }, done: true }),
    );
    await expect(ollama().generateJSON(schema, user, image)).resolves.toEqual({
      drug: "Metformin",
    });
    const [url] = mock.mock.calls[0] as [string];
    expect(url).toBe("http://localhost:11434/api/chat");
    const b = body(mock);
    expect(b.stream).toBe(false);
    expect(b.format).toMatchObject({ type: "object" });
    expect((b.messages as Array<{ images?: string[] }>).at(-1)?.images).toEqual(["IMG"]);
  });

  it("explains OLLAMA_ORIGINS when the request is blocked", async () => {
    vi.useFakeTimers();
    try {
      const mock = vi.fn().mockRejectedValue(new TypeError("Failed to fetch"));
      vi.stubGlobal("fetch", mock);
      const pending = expect(ollama().generateJSON(schema, user)).rejects.toMatchObject({
        kind: "cors",
      });
      await vi.runAllTimersAsync();
      await pending;
    } finally {
      vi.useRealTimers();
    }
  });

  it("streams NDJSON chunks", async () => {
    stubFetch(
      streamResponse([
        '{"message":{"content":"Hi"},"done":false}\n{"message":{"content":" there"},',
        '"done":false}\n{"done":true}\n',
      ]),
    );
    await expect(collect(ollama().streamText(user))).resolves.toBe("Hi there");
  });

  it("reports cancellation as an aborted error", async () => {
    const controller = new AbortController();
    controller.abort();
    vi.stubGlobal("fetch", vi.fn().mockRejectedValue(new DOMException("Aborted", "AbortError")));
    await expect(
      ollama().generateJSON(schema, user, [], { signal: controller.signal }),
    ).rejects.toMatchObject({
      kind: "aborted",
    });
  });
});
