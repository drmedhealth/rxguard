import type * as AnthropicSDK from "@anthropic-ai/sdk";
import type { BetaMessage } from "@anthropic-ai/sdk/resources/beta/messages/messages";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { z } from "zod";
import { createProvider } from "./index";
import { collect } from "@/test/fixtures";

const sdk = vi.hoisted(() => ({
  stream: vi.fn(),
  constructorArgs: [] as unknown[],
}));

vi.mock("@anthropic-ai/sdk", async (importOriginal) => {
  const actual = await importOriginal<typeof AnthropicSDK>();
  const Real = actual.default;
  class FakeAnthropic {
    static APIError = Real.APIError;
    static APIUserAbortError = Real.APIUserAbortError;
    static APIConnectionError = Real.APIConnectionError;
    beta = { messages: { stream: sdk.stream } };
    constructor(options: unknown) {
      sdk.constructorArgs.push(options);
    }
  }
  return { default: FakeAnthropic };
});

function message(overrides: Partial<BetaMessage>): BetaMessage {
  return {
    id: "msg_1",
    type: "message",
    role: "assistant",
    model: "claude-opus-5-5",
    content: [],
    stop_reason: "end_turn",
    stop_sequence: null,
    stop_details: null,
    usage: {} as BetaMessage["usage"],
    container: null,
    context_management: null,
    ...overrides,
  } as BetaMessage;
}

function fakeStream(final: BetaMessage, deltas: string[] = []) {
  return {
    finalMessage: vi.fn(async () => final),
    async *[Symbol.asyncIterator]() {
      for (const text of deltas) {
        yield { type: "content_block_delta", index: 0, delta: { type: "text_delta", text } };
      }
    },
  };
}

const provider = () =>
  createProvider({
    provider: "anthropic",
    apiKey: "sk-ant-test",
    model: "claude-opus-5-5",
    effort: "medium",
  });

const schema = z.object({ ok: z.boolean() });

beforeEach(() => {
  sdk.stream.mockReset();
  sdk.constructorArgs.length = 0;
});

describe("Anthropic adapter", () => {
  it("sends a request that follows the Claude Opus 5.5 rules", async () => {
    sdk.stream.mockReturnValue(
      fakeStream(message({ content: [{ type: "text", text: '{"ok":true}', citations: null }] })),
    );
    const result = await provider().generateJSON(
      schema,
      [
        { role: "system", content: "Be careful." },
        { role: "user", content: "Hi" },
      ],
      [{ mediaType: "image/png", base64: "AAAA" }],
    );
    expect(result).toEqual({ ok: true });
    expect(sdk.constructorArgs[0]).toMatchObject({
      apiKey: "sk-ant-test",
      dangerouslyAllowBrowser: true,
    });

    const params = sdk.stream.mock.calls[0]?.[0] as Record<string, unknown>;
    expect(params.model).toBe("claude-opus-5-5");
    expect(params.betas).toEqual(["server-side-fallback-2026-07-01"]);
    expect(params.fallbacks).toBe("default");
    expect(params.system).toBe("Be careful.");
    expect(params.output_config).toMatchObject({
      effort: "medium",
      format: { type: "json_schema" },
    });
    // Forbidden on this model:
    for (const key of ["temperature", "top_p", "top_k", "thinking", "tool_choice"]) {
      expect(params).not.toHaveProperty(key);
    }
    const messages = params.messages as Array<{ role: string; content: unknown }>;
    expect(messages.at(-1)?.role).toBe("user"); // no assistant prefill
    expect(messages[0]?.content).toEqual([
      { type: "image", source: { type: "base64", media_type: "image/png", data: "AAAA" } },
      { type: "text", text: "Hi" },
    ]);
  });

  it("turns a refusal into a typed error before reading content", async () => {
    sdk.stream.mockReturnValue(
      fakeStream(
        message({
          stop_reason: "refusal",
          stop_details: {
            type: "refusal",
            category: null,
            explanation: "Declined",
          } as BetaMessage["stop_details"],
          content: [{ type: "text", text: '{"ok":true}', citations: null }],
        }),
      ),
    );
    await expect(
      provider().generateJSON(schema, [{ role: "user", content: "x" }]),
    ).rejects.toMatchObject({
      kind: "refusal",
    });
  });

  it("reports truncation", async () => {
    sdk.stream.mockReturnValue(fakeStream(message({ stop_reason: "max_tokens" })));
    await expect(
      provider().generateJSON(schema, [{ role: "user", content: "x" }]),
    ).rejects.toMatchObject({
      kind: "truncated",
    });
  });

  it("maps SDK HTTP errors", async () => {
    const { default: Anthropic } = await import("@anthropic-ai/sdk");
    sdk.stream.mockImplementation(() => {
      throw Anthropic.APIError.generate(
        401,
        { error: { message: "invalid x-api-key" } },
        "invalid",
        new Headers(),
      );
    });
    await expect(
      provider().generateJSON(schema, [{ role: "user", content: "x" }]),
    ).rejects.toMatchObject({
      kind: "auth",
    });
  });

  it("streams text deltas", async () => {
    sdk.stream.mockReturnValue(fakeStream(message({}), ["Hel", "lo"]));
    await expect(collect(provider().streamText([{ role: "user", content: "x" }]))).resolves.toBe(
      "Hello",
    );
    const params = sdk.stream.mock.calls[0]?.[0] as Record<string, unknown>;
    expect(params.output_config).toEqual({ effort: "medium" });
  });
});
