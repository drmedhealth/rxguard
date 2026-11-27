/**
 * OpenAI Chat Completions adapter. Also used for any OpenAI-compatible endpoint
 * (OpenRouter) via `createOpenAICompatibleAdapter`.
 *
 * JSON uses `response_format: { type: "json_schema", strict: true }`. Sampling
 * parameters are intentionally omitted: reasoning models reject non-default values.
 */
import type { ProviderId } from "@/domain/schemas";
import { AIError, refusalError, truncatedError } from "./errors";
import { guardStream, postToProvider } from "./http";
import { readSSEData } from "./sse";
import type { ChatMessage, ImageInput, ProviderAdapter, ProviderConfig } from "./types";

type OpenAIContentPart =
  { type: "text"; text: string } | { type: "image_url"; image_url: { url: string } };

interface OpenAIMessage {
  role: "system" | "user" | "assistant";
  content: string | OpenAIContentPart[];
}

interface OpenAIChoice {
  finish_reason?: string | null;
  message?: { content?: string | null; refusal?: string | null };
  delta?: { content?: string | null; refusal?: string | null };
}

interface OpenAIResponse {
  choices?: OpenAIChoice[];
}

export function toOpenAIMessages(messages: ChatMessage[], images: ImageInput[]): OpenAIMessage[] {
  const lastUserIndex = messages.map((m) => m.role).lastIndexOf("user");
  return messages.map((message, index) => {
    if (index !== lastUserIndex || images.length === 0) {
      return { role: message.role, content: message.content };
    }
    return {
      role: "user",
      content: [
        ...images.map((image): OpenAIContentPart => ({
          type: "image_url",
          image_url: { url: `data:${image.mediaType};base64,${image.base64}` },
        })),
        { type: "text", text: message.content },
      ],
    };
  });
}

interface CompatibleOptions {
  provider: ProviderId;
  baseUrl: string;
  extraHeaders?: Record<string, string>;
}

export function createOpenAICompatibleAdapter(
  config: ProviderConfig,
  { provider, baseUrl, extraHeaders = {} }: CompatibleOptions,
): ProviderAdapter {
  const url = `${baseUrl.replace(/\/$/, "")}/chat/completions`;
  const headers = { Authorization: `Bearer ${config.apiKey}`, ...extraHeaders };

  return {
    async completeJSON(jsonSchema, messages, images, options) {
      const response = await postToProvider(
        provider,
        url,
        headers,
        {
          model: config.model,
          messages: toOpenAIMessages(messages, images),
          max_completion_tokens: options.maxTokens ?? 16000,
          response_format: {
            type: "json_schema",
            json_schema: {
              name: options.schemaName ?? "response",
              strict: true,
              schema: jsonSchema,
            },
          },
        },
        options.signal,
      );
      const data = (await response.json()) as OpenAIResponse;
      const choice = data.choices?.[0];
      if (!choice?.message) {
        throw new AIError("invalid_output", provider, "The provider returned an empty response.");
      }
      if (choice.message.refusal) throw refusalError(provider, choice.message.refusal);
      if (choice.finish_reason === "length") throw truncatedError(provider);
      return choice.message.content ?? "";
    },

    async *streamText(messages, images, options) {
      const response = await postToProvider(
        provider,
        url,
        headers,
        {
          model: config.model,
          messages: toOpenAIMessages(messages, images),
          max_completion_tokens: options.maxTokens ?? 8000,
          stream: true,
        },
        options.signal,
      );
      if (!response.body) return;
      for await (const data of guardStream(provider, readSSEData(response.body), options.signal)) {
        const chunk = JSON.parse(data) as OpenAIResponse;
        const delta = chunk.choices?.[0]?.delta;
        if (delta?.refusal) throw refusalError(provider, delta.refusal);
        if (delta?.content) yield delta.content;
      }
    },
  };
}

export const OPENAI_BASE_URL = "https://api.openai.com/v1";

export function createOpenAIAdapter(config: ProviderConfig): ProviderAdapter {
  return createOpenAICompatibleAdapter(config, {
    provider: "openai",
    baseUrl: config.baseUrl || OPENAI_BASE_URL,
  });
}
