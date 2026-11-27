import type { ProviderId } from "@/domain/schemas";
import type { z } from "zod";
import { createAnthropicAdapter } from "./anthropic";
import { AIError } from "./errors";
import { createGeminiAdapter } from "./gemini";
import { parseWithSchema, toProviderJSONSchema } from "./json";
import { createOllamaAdapter } from "./ollama";
import { createOpenAIAdapter } from "./openai";
import { createOpenRouterAdapter } from "./openrouter";
import type {
  CallOptions,
  ChatMessage,
  ImageInput,
  LLMProvider,
  ProviderAdapter,
  ProviderConfig,
} from "./types";

const ADAPTERS: Record<ProviderId, (config: ProviderConfig) => ProviderAdapter> = {
  anthropic: createAnthropicAdapter,
  openai: createOpenAIAdapter,
  gemini: createGeminiAdapter,
  openrouter: createOpenRouterAdapter,
  ollama: createOllamaAdapter,
};

/** How many times invalid JSON is sent back to the model with validation feedback. */
export const MAX_REPAIR_ATTEMPTS = 1;

/**
 * Wraps a provider adapter with the shared contract: JSON Schema derived from
 * zod, tolerant JSON extraction, zod validation, and one repair round-trip that
 * shows the model exactly which fields failed.
 */
export function createProvider(
  config: ProviderConfig,
  adapterFactory: (config: ProviderConfig) => ProviderAdapter = ADAPTERS[config.provider],
): LLMProvider {
  const adapter = adapterFactory(config);

  return {
    id: config.provider,
    model: config.model,

    async generateJSON<S extends z.ZodType>(
      schema: S,
      messages: ChatMessage[],
      images: ImageInput[] = [],
      options: CallOptions = {},
    ): Promise<z.infer<S>> {
      const jsonSchema = toProviderJSONSchema(schema);
      let conversation = messages;
      for (let attempt = 0; ; attempt += 1) {
        const raw = await adapter.completeJSON(jsonSchema, conversation, images, options);
        const result = parseWithSchema(schema, raw);
        if (result.ok) return result.data;
        if (attempt >= MAX_REPAIR_ATTEMPTS) {
          throw new AIError(
            "invalid_output",
            config.provider,
            "The model returned data in an unexpected shape.",
            "Try again, or choose a model with reliable JSON output.",
          );
        }
        conversation = [
          ...messages,
          { role: "assistant", content: raw.slice(0, 20000) },
          {
            role: "user",
            content: `Your previous reply did not match the required JSON schema:\n${result.issues}\nReply again with only the corrected JSON object.`,
          },
        ];
      }
    },

    streamText(messages, images = [], options = {}) {
      return adapter.streamText(messages, images, options);
    },
  };
}

export type { CallOptions, ChatMessage, ImageInput, LLMProvider, ProviderConfig } from "./types";
