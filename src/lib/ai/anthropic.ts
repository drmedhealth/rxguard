/**
 * Anthropic adapter, built on the official SDK and called directly from the browser.
 *
 * Request rules for Claude Opus 5.5 (see the Claude API docs):
 * - thinking is always adaptive: we omit `thinking` (never "disabled" or budget_tokens)
 * - no temperature / top_p / top_k and no assistant prefill
 * - JSON comes from structured outputs (`output_config.format`), not forced tool_choice
 * - `output_config.effort` is set explicitly
 * - server-side fallbacks are enabled (`fallbacks: "default"`)
 * - `stop_reason` is checked (refusal / max_tokens) before content is read
 * - responses are streamed so long outputs never hit HTTP timeouts
 */
import Anthropic from "@anthropic-ai/sdk";
import type {
  BetaContentBlockParam,
  BetaMessage,
  BetaMessageParam,
} from "@anthropic-ai/sdk/resources/beta/messages/messages";
import {
  abortedError,
  AIError,
  errorFromStatus,
  networkError,
  refusalError,
  truncatedError,
} from "./errors";
import type {
  CallOptions,
  ChatMessage,
  ImageInput,
  JSONSchema,
  ProviderAdapter,
  ProviderConfig,
} from "./types";

export const ANTHROPIC_BETAS = ["server-side-fallback-2026-07-01"];
const DEFAULT_JSON_MAX_TOKENS = 32000;
const DEFAULT_TEXT_MAX_TOKENS = 16000;

/** Splits chat messages into Anthropic's top-level `system` and `messages`. */
export function toAnthropicMessages(
  messages: ChatMessage[],
  images: ImageInput[],
): { system: string | undefined; messages: BetaMessageParam[] } {
  const system = messages
    .filter((m) => m.role === "system")
    .map((m) => m.content)
    .join("\n\n");
  const turns = messages.filter((m) => m.role !== "system");
  const lastUserIndex = turns.map((m) => m.role).lastIndexOf("user");

  const out: BetaMessageParam[] = turns.map((message, index) => {
    if (index !== lastUserIndex || images.length === 0) {
      return {
        role: message.role === "assistant" ? "assistant" : "user",
        content: message.content,
      };
    }
    const content: BetaContentBlockParam[] = [
      ...images.map((image): BetaContentBlockParam => ({
        type: "image",
        source: { type: "base64", media_type: image.mediaType, data: image.base64 },
      })),
      { type: "text", text: message.content },
    ];
    return { role: "user", content };
  });
  return { system: system || undefined, messages: out };
}

function mapError(error: unknown): unknown {
  if (error instanceof AIError) return error;
  if (error instanceof Anthropic.APIUserAbortError) return abortedError("anthropic");
  if (error instanceof Anthropic.APIConnectionError) return networkError("anthropic");
  if (error instanceof Anthropic.APIError && typeof error.status === "number") {
    return errorFromStatus("anthropic", error.status, error.message);
  }
  return error;
}

/** Throws on refusal / truncation, otherwise returns the concatenated text blocks. */
export function readText(message: BetaMessage): string {
  if (message.stop_reason === "refusal") {
    throw refusalError("anthropic", message.stop_details?.explanation);
  }
  if (message.stop_reason === "max_tokens") throw truncatedError("anthropic");
  return message.content
    .filter((block) => block.type === "text")
    .map((block) => block.text)
    .join("");
}

export function createAnthropicAdapter(config: ProviderConfig): ProviderAdapter {
  const client = new Anthropic({
    apiKey: config.apiKey,
    dangerouslyAllowBrowser: true,
    maxRetries: 2,
  });
  const effort = config.effort ?? "medium";

  return {
    async completeJSON(jsonSchema: JSONSchema, messages, images, options: CallOptions) {
      const { system, messages: turns } = toAnthropicMessages(messages, images);
      try {
        const stream = client.beta.messages.stream(
          {
            model: config.model,
            max_tokens: options.maxTokens ?? DEFAULT_JSON_MAX_TOKENS,
            betas: ANTHROPIC_BETAS,
            fallbacks: "default",
            ...(system ? { system } : {}),
            messages: turns,
            output_config: { effort, format: { type: "json_schema", schema: jsonSchema } },
          },
          { signal: options.signal },
        );
        return readText(await stream.finalMessage());
      } catch (error) {
        throw mapError(error);
      }
    },

    async *streamText(messages, images, options: CallOptions) {
      const { system, messages: turns } = toAnthropicMessages(messages, images);
      try {
        const stream = client.beta.messages.stream(
          {
            model: config.model,
            max_tokens: options.maxTokens ?? DEFAULT_TEXT_MAX_TOKENS,
            betas: ANTHROPIC_BETAS,
            fallbacks: "default",
            ...(system ? { system } : {}),
            messages: turns,
            output_config: { effort },
          },
          { signal: options.signal },
        );
        for await (const event of stream) {
          if (event.type === "content_block_delta" && event.delta.type === "text_delta") {
            yield event.delta.text;
          }
        }
        const final = await stream.finalMessage();
        // Partial text from a mid-stream refusal must not be trusted.
        if (final.stop_reason === "refusal") {
          throw refusalError("anthropic", final.stop_details?.explanation);
        }
      } catch (error) {
        throw mapError(error);
      }
    },
  };
}
