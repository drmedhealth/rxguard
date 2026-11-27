/**
 * Google Gemini adapter (Generative Language API, v1beta).
 * JSON uses `responseMimeType: application/json` with `responseJsonSchema`.
 */
import { AIError, refusalError, truncatedError } from "./errors";
import { guardStream, postToProvider } from "./http";
import { readSSEData } from "./sse";
import type { ChatMessage, ImageInput, ProviderAdapter, ProviderConfig } from "./types";

export const GEMINI_BASE_URL = "https://generativelanguage.googleapis.com/v1beta";

type GeminiPart = { text: string } | { inlineData: { mimeType: string; data: string } };

interface GeminiContent {
  role: "user" | "model";
  parts: GeminiPart[];
}

interface GeminiResponse {
  candidates?: Array<{
    finishReason?: string;
    content?: { parts?: Array<{ text?: string; thought?: boolean }> };
  }>;
  promptFeedback?: { blockReason?: string };
}

export function toGeminiRequest(
  messages: ChatMessage[],
  images: ImageInput[],
): { systemInstruction?: { parts: GeminiPart[] }; contents: GeminiContent[] } {
  const system = messages
    .filter((m) => m.role === "system")
    .map((m) => m.content)
    .join("\n\n");
  const turns = messages.filter((m) => m.role !== "system");
  const lastUserIndex = turns.map((m) => m.role).lastIndexOf("user");
  const contents = turns.map((message, index): GeminiContent => {
    const parts: GeminiPart[] =
      index === lastUserIndex
        ? images.map((image) => ({ inlineData: { mimeType: image.mediaType, data: image.base64 } }))
        : [];
    parts.push({ text: message.content });
    return { role: message.role === "assistant" ? "model" : "user", parts };
  });
  return { ...(system ? { systemInstruction: { parts: [{ text: system }] } } : {}), contents };
}

function readCandidateText(data: GeminiResponse): string {
  if (data.promptFeedback?.blockReason) {
    throw refusalError("gemini", `Blocked: ${data.promptFeedback.blockReason}`);
  }
  const candidate = data.candidates?.[0];
  if (candidate?.finishReason === "SAFETY" || candidate?.finishReason === "PROHIBITED_CONTENT") {
    throw refusalError("gemini");
  }
  return (candidate?.content?.parts ?? [])
    .filter((part) => !part.thought)
    .map((part) => part.text ?? "")
    .join("");
}

export function createGeminiAdapter(config: ProviderConfig): ProviderAdapter {
  const base = `${GEMINI_BASE_URL}/models/${encodeURIComponent(config.model)}`;
  const headers = { "x-goog-api-key": config.apiKey };

  return {
    async completeJSON(jsonSchema, messages, images, options) {
      const response = await postToProvider(
        "gemini",
        `${base}:generateContent`,
        headers,
        {
          ...toGeminiRequest(messages, images),
          generationConfig: {
            responseMimeType: "application/json",
            responseJsonSchema: jsonSchema,
            maxOutputTokens: options.maxTokens ?? 16000,
          },
        },
        options.signal,
      );
      const data = (await response.json()) as GeminiResponse;
      const candidate = data.candidates?.[0];
      if (candidate?.finishReason === "MAX_TOKENS") throw truncatedError("gemini");
      const text = readCandidateText(data);
      if (!text)
        throw new AIError("invalid_output", "gemini", "Gemini returned an empty response.");
      return text;
    },

    async *streamText(messages, images, options) {
      const response = await postToProvider(
        "gemini",
        `${base}:streamGenerateContent?alt=sse`,
        headers,
        {
          ...toGeminiRequest(messages, images),
          generationConfig: { maxOutputTokens: options.maxTokens ?? 8000 },
        },
        options.signal,
      );
      if (!response.body) return;
      for await (const data of guardStream("gemini", readSSEData(response.body), options.signal)) {
        const text = readCandidateText(JSON.parse(data) as GeminiResponse);
        if (text) yield text;
      }
    },
  };
}
