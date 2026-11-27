/**
 * Ollama adapter (local models via `/api/chat`). JSON uses the `format` field
 * with a JSON schema. The browser talks to Ollama directly, so Ollama must
 * allow this origin through the OLLAMA_ORIGINS environment variable.
 */
import { AIError, truncatedError } from "./errors";
import { guardStream, postToProvider } from "./http";
import { readLines } from "./sse";
import type { ChatMessage, ImageInput, ProviderAdapter, ProviderConfig } from "./types";

export const OLLAMA_DEFAULT_URL = "http://localhost:11434";

interface OllamaMessage {
  role: "system" | "user" | "assistant";
  content: string;
  images?: string[];
}

interface OllamaChunk {
  message?: { content?: string };
  done?: boolean;
  done_reason?: string;
  error?: string;
}

export function toOllamaMessages(messages: ChatMessage[], images: ImageInput[]): OllamaMessage[] {
  const lastUserIndex = messages.map((m) => m.role).lastIndexOf("user");
  return messages.map((message, index) =>
    index === lastUserIndex && images.length > 0
      ? { role: message.role, content: message.content, images: images.map((i) => i.base64) }
      : { role: message.role, content: message.content },
  );
}

export function createOllamaAdapter(config: ProviderConfig): ProviderAdapter {
  const baseUrl = (config.baseUrl || OLLAMA_DEFAULT_URL).replace(/\/$/, "");
  const url = `${baseUrl}/api/chat`;

  return {
    async completeJSON(jsonSchema, messages, images, options) {
      const response = await postToProvider(
        "ollama",
        url,
        {},
        {
          model: config.model,
          messages: toOllamaMessages(messages, images),
          format: jsonSchema,
          stream: false,
          options: { num_predict: options.maxTokens ?? 8000 },
        },
        options.signal,
        baseUrl,
      );
      const data = (await response.json()) as OllamaChunk;
      if (data.error) throw new AIError("bad_request", "ollama", data.error);
      if (data.done_reason === "length") throw truncatedError("ollama");
      return data.message?.content ?? "";
    },

    async *streamText(messages, images, options) {
      const response = await postToProvider(
        "ollama",
        url,
        {},
        { model: config.model, messages: toOllamaMessages(messages, images), stream: true },
        options.signal,
        baseUrl,
      );
      if (!response.body) return;
      for await (const line of guardStream("ollama", readLines(response.body), options.signal)) {
        if (!line.trim()) continue;
        const chunk = JSON.parse(line) as OllamaChunk;
        if (chunk.error) throw new AIError("bad_request", "ollama", chunk.error);
        if (chunk.message?.content) yield chunk.message.content;
      }
    },
  };
}
