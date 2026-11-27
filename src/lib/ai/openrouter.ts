import { createOpenAICompatibleAdapter } from "./openai";
import type { ProviderAdapter, ProviderConfig } from "./types";

export const OPENROUTER_BASE_URL = "https://openrouter.ai/api/v1";

/** OpenRouter speaks the OpenAI Chat Completions protocol. */
export function createOpenRouterAdapter(config: ProviderConfig): ProviderAdapter {
  return createOpenAICompatibleAdapter(config, {
    provider: "openrouter",
    baseUrl: OPENROUTER_BASE_URL,
    extraHeaders: {
      "HTTP-Referer":
        typeof window === "undefined" ? "https://rxguard.app" : window.location.origin,
      "X-Title": "RxGuard",
    },
  });
}
