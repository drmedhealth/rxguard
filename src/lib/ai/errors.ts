import type { ProviderId } from "@/domain/schemas";

export type AIErrorKind =
  | "auth"
  | "rate_limit"
  | "network"
  | "cors"
  | "refusal"
  | "invalid_output"
  | "truncated"
  | "bad_request"
  | "server"
  | "aborted";

const PROVIDER_LABEL: Record<ProviderId, string> = {
  anthropic: "Anthropic",
  openai: "OpenAI",
  gemini: "Google Gemini",
  openrouter: "OpenRouter",
  ollama: "Ollama",
};

/** Typed error with a user-facing message and an actionable hint. */
export class AIError extends Error {
  constructor(
    readonly kind: AIErrorKind,
    readonly provider: ProviderId,
    message: string,
    readonly hint?: string,
    readonly status?: number,
  ) {
    super(message);
    this.name = "AIError";
  }
}

export function isAIError(error: unknown): error is AIError {
  return error instanceof AIError;
}

/**
 * Masks anything that looks like an API key or bearer token. Provider error
 * bodies are shown in the UI, and some echo (part of) the credential back.
 */
export function redactSecrets(text: string): string {
  return text
    .replace(/\b(sk-[A-Za-z0-9_-]{6,}|AIza[0-9A-Za-z_-]{20,})/g, "[redacted key]")
    .replace(/\b(Bearer\s+)[A-Za-z0-9._~+/=-]{8,}/gi, "$1[redacted]")
    .replace(/([?&](?:key|api_key|apikey|access_token)=)[^&\s"']+/gi, "$1[redacted]");
}

/** Pulls a human-readable message out of a provider's JSON error body. */
export function extractErrorMessage(body: string): string {
  return redactSecrets(extractRawErrorMessage(body));
}

function extractRawErrorMessage(body: string): string {
  try {
    const parsed: unknown = JSON.parse(body);
    if (parsed && typeof parsed === "object") {
      const record = parsed as Record<string, unknown>;
      const error = record.error;
      if (typeof error === "string") return error;
      if (error && typeof error === "object") {
        const message = (error as Record<string, unknown>).message;
        if (typeof message === "string") return message;
      }
      if (typeof record.message === "string") return record.message;
    }
  } catch {
    // not JSON
  }
  return body.slice(0, 300);
}

/** Maps an HTTP status from a provider to a typed, helpful error. */
export function errorFromStatus(provider: ProviderId, status: number, body = ""): AIError {
  const label = PROVIDER_LABEL[provider];
  const detail = extractErrorMessage(body);
  // Gemini answers 400 INVALID_ARGUMENT ("API key not valid") for a bad key.
  const badKey =
    status === 400 && /api[ _-]?key/i.test(detail) && /invalid|not valid/i.test(detail);
  if (status === 401 || status === 403 || badKey) {
    return new AIError(
      "auth",
      provider,
      `${label} rejected the API key.`,
      "Check that the key is correct, active and has access to the selected model.",
      status,
    );
  }
  if (status === 429) {
    return new AIError(
      "rate_limit",
      provider,
      `${label} rate limit or quota reached.`,
      "Wait a minute and try again, or check your plan's usage limits.",
      status,
    );
  }
  if (status === 404) {
    return new AIError(
      "bad_request",
      provider,
      `${label} could not find the model or endpoint.`,
      provider === "ollama"
        ? "Pull the model first, e.g. `ollama pull <model>`, and check the base URL."
        : "Check the model name in Settings.",
      status,
    );
  }
  if (status >= 500) {
    return new AIError(
      "server",
      provider,
      `${label} is having trouble right now (HTTP ${status}).`,
      "This is usually temporary. Try again shortly.",
      status,
    );
  }
  return new AIError(
    "bad_request",
    provider,
    `${label} rejected the request: ${detail || `HTTP ${status}`}`,
    "Check the model name and that it supports structured output and images.",
    status,
  );
}

/** Errors thrown by `fetch` itself (no response): usually CORS or connectivity. */
export function networkError(provider: ProviderId, baseUrl?: string): AIError {
  if (provider === "ollama") {
    return new AIError(
      "cors",
      provider,
      `Could not reach Ollama at ${baseUrl ?? "the configured URL"}.`,
      `Make sure Ollama is running and allows this site: set OLLAMA_ORIGINS=${
        typeof window === "undefined" ? "<this origin>" : window.location.origin
      } and restart Ollama.`,
    );
  }
  return new AIError(
    "network",
    provider,
    `Could not reach ${PROVIDER_LABEL[provider]}.`,
    "Check your internet connection, VPN or any extension blocking the request.",
  );
}

export function abortedError(provider: ProviderId): AIError {
  return new AIError("aborted", provider, "Request cancelled.");
}

export function refusalError(provider: ProviderId, detail?: string | null): AIError {
  return new AIError(
    "refusal",
    provider,
    "The model declined to answer this request.",
    detail ?? "Try rephrasing, or ask a pharmacist directly.",
  );
}

export function truncatedError(provider: ProviderId): AIError {
  return new AIError(
    "truncated",
    provider,
    "The response was cut off before it finished.",
    "Try again with fewer medications, or pick a model with a larger output limit.",
  );
}

/** A single user-facing line for toasts and inline alerts. */
export function describeError(error: unknown): { title: string; hint?: string } {
  if (isAIError(error)) return { title: error.message, hint: error.hint };
  if (error instanceof Error) return { title: redactSecrets(error.message) };
  return { title: "Something went wrong." };
}
