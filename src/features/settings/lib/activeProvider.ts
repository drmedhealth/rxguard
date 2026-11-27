import type { ProviderId } from "@/domain/schemas";
import { createProvider, type LLMProvider } from "@/lib/ai";
import { PROVIDERS } from "@/lib/ai/providers";
import { loadApiKey } from "@/lib/crypto/keystore";
import { useSettingsStore } from "@/stores/settingsStore";

/** Builds a provider for `id` from current settings and the encrypted keystore. */
export async function buildProvider(
  id: ProviderId,
  apiKeyOverride?: string,
): Promise<LLMProvider | null> {
  const settings = useSettingsStore.getState();
  const info = PROVIDERS[id];
  const apiKey = apiKeyOverride ?? (await loadApiKey(id)) ?? "";
  if (info.requiresKey && !apiKey) return null;
  return createProvider({
    provider: id,
    apiKey,
    model: settings.models[id].trim() || info.defaultModel,
    baseUrl: id === "ollama" ? settings.ollamaBaseUrl : undefined,
    effort: settings.effort,
  });
}

/** The provider selected in Settings, or null if it has no key yet. */
export function getActiveProvider(): Promise<LLMProvider | null> {
  return buildProvider(useSettingsStore.getState().provider);
}
