import type { ProviderId } from "@/domain/schemas";

export interface ProviderInfo {
  id: ProviderId;
  label: string;
  defaultModel: string;
  requiresKey: boolean;
  keyPlaceholder: string;
  keyUrl: string;
  /** Whether a custom base URL is configurable. */
  configurableBaseUrl: boolean;
  defaultBaseUrl?: string;
  notes: string;
}

/** Provider catalogue shown in Settings. Anthropic is the default. */
export const PROVIDERS: Record<ProviderId, ProviderInfo> = {
  anthropic: {
    id: "anthropic",
    label: "Anthropic",
    defaultModel: "claude-opus-5-5",
    requiresKey: true,
    keyPlaceholder: "sk-ant-…",
    keyUrl: "https://platform.claude.com/settings/keys",
    configurableBaseUrl: false,
    notes: "Structured outputs, vision and server-side fallbacks. Recommended.",
  },
  openai: {
    id: "openai",
    label: "OpenAI",
    defaultModel: "gpt-5.5",
    requiresKey: true,
    keyPlaceholder: "sk-…",
    keyUrl: "https://platform.openai.com/api-keys",
    configurableBaseUrl: false,
    notes: "Chat Completions with strict JSON schema output.",
  },
  gemini: {
    id: "gemini",
    label: "Google Gemini",
    defaultModel: "gemini-3.8-flash",
    requiresKey: true,
    keyPlaceholder: "AIza…",
    keyUrl: "https://aistudio.google.com/apikey",
    configurableBaseUrl: false,
    notes: "generateContent with a JSON response schema.",
  },
  openrouter: {
    id: "openrouter",
    label: "OpenRouter",
    defaultModel: "anthropic/claude-opus-5.5",
    requiresKey: true,
    keyPlaceholder: "sk-or-…",
    keyUrl: "https://openrouter.ai/keys",
    configurableBaseUrl: false,
    notes: "Many models behind one key. Pick a model that supports JSON schema output.",
  },
  ollama: {
    id: "ollama",
    label: "Ollama (local)",
    defaultModel: "llama3.2-vision",
    requiresKey: false,
    keyPlaceholder: "Not required",
    keyUrl: "https://ollama.com/download",
    configurableBaseUrl: true,
    defaultBaseUrl: "http://localhost:11434",
    notes: "Runs on your machine. Set OLLAMA_ORIGINS to this site's origin.",
  },
};

export const PROVIDER_ORDER: ProviderId[] = [
  "anthropic",
  "openai",
  "gemini",
  "openrouter",
  "ollama",
];
