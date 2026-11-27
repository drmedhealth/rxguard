import type { ProviderId } from "@/domain/schemas";

export interface ModelOption {
  id: string;
  /** Short human hint shown next to the id, e.g. "best accuracy". */
  note: string;
}

export interface ProviderInfo {
  id: ProviderId;
  label: string;
  defaultModel: string;
  /** Models offered in the Settings dropdown. Any other id can be entered via "Custom model…". */
  modelOptions: readonly ModelOption[];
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
    modelOptions: [
      { id: "claude-opus-5-5", note: "best accuracy" },
      { id: "claude-sonnet-5-5", note: "faster, lower cost" },
      { id: "claude-haiku-5-5", note: "fastest, lowest cost" },
    ],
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
    modelOptions: [
      { id: "gpt-5.5", note: "best accuracy" },
      { id: "gpt-5.4-mini", note: "faster, lower cost" },
    ],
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
    modelOptions: [
      { id: "gemini-3.8-flash", note: "recommended" },
      { id: "gemini-3.6-flash", note: "previous version" },
      { id: "gemini-3.5-flash-lite", note: "lowest cost" },
    ],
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
    modelOptions: [
      { id: "anthropic/claude-opus-5.5", note: "best accuracy" },
      { id: "anthropic/claude-sonnet-5.5", note: "faster, lower cost" },
      { id: "openai/gpt-5.5", note: "OpenAI" },
      { id: "google/gemini-3.8-flash", note: "Google" },
    ],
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
    modelOptions: [
      { id: "llama3.2-vision", note: "recommended" },
      { id: "qwen2.5vl", note: "vision" },
      { id: "gemma3", note: "vision" },
      { id: "llava", note: "vision" },
    ],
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
