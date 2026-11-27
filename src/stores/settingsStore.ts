import {
  type Effort,
  EffortSchema,
  PROVIDER_IDS,
  type ProviderId,
  ProviderIdSchema,
  type Quality,
  QualitySchema,
} from "@/domain/schemas";
import { PROVIDERS } from "@/lib/ai/providers";
import { z } from "zod";
import { create } from "zustand";
import { persist } from "zustand/middleware";
import { persistOptions } from "./persist";

const defaultModels = Object.fromEntries(
  PROVIDER_IDS.map((id) => [id, PROVIDERS[id].defaultModel]),
) as Record<ProviderId, string>;

const PersistedSettingsSchema = z.object({
  provider: ProviderIdSchema.catch("anthropic"),
  models: z.record(z.string(), z.string()).catch({}),
  ollamaBaseUrl: z.string().catch(PROVIDERS.ollama.defaultBaseUrl ?? ""),
  effort: EffortSchema.catch("medium"),
  quality: QualitySchema.catch("auto"),
  remindersEnabled: z.boolean().catch(false),
  onboardingDismissed: z.boolean().catch(false),
});

interface SettingsState {
  provider: ProviderId;
  models: Record<ProviderId, string>;
  ollamaBaseUrl: string;
  effort: Effort;
  quality: Quality;
  remindersEnabled: boolean;
  /** The first-run guide was closed. */
  onboardingDismissed: boolean;
  /** Providers with an encrypted key on this device (not persisted; read from the keystore). */
  storedKeys: ProviderId[];
  setProvider: (provider: ProviderId) => void;
  setModel: (provider: ProviderId, model: string) => void;
  setOllamaBaseUrl: (url: string) => void;
  setEffort: (effort: Effort) => void;
  setQuality: (quality: Quality) => void;
  setRemindersEnabled: (enabled: boolean) => void;
  setOnboardingDismissed: (dismissed: boolean) => void;
  setStoredKeys: (providers: ProviderId[]) => void;
}

type PersistedSettings = Pick<
  SettingsState,
  | "provider"
  | "models"
  | "ollamaBaseUrl"
  | "effort"
  | "quality"
  | "remindersEnabled"
  | "onboardingDismissed"
>;

export const useSettingsStore = create<SettingsState>()(
  persist(
    (set) => ({
      provider: "anthropic",
      models: defaultModels,
      ollamaBaseUrl: PROVIDERS.ollama.defaultBaseUrl ?? "",
      effort: "medium",
      quality: "auto",
      remindersEnabled: false,
      onboardingDismissed: false,
      storedKeys: [],
      setProvider: (provider) => set({ provider }),
      setModel: (provider, model) => set((s) => ({ models: { ...s.models, [provider]: model } })),
      setOllamaBaseUrl: (ollamaBaseUrl) => set({ ollamaBaseUrl }),
      setEffort: (effort) => set({ effort }),
      setQuality: (quality) => set({ quality }),
      setRemindersEnabled: (remindersEnabled) => set({ remindersEnabled }),
      setOnboardingDismissed: (onboardingDismissed) => set({ onboardingDismissed }),
      setStoredKeys: (storedKeys) => set({ storedKeys }),
    }),
    {
      ...persistOptions<SettingsState, PersistedSettings>(
        "settings",
        1,
        (s) => ({
          provider: s.provider,
          models: s.models,
          ollamaBaseUrl: s.ollamaBaseUrl,
          effort: s.effort,
          quality: s.quality,
          remindersEnabled: s.remindersEnabled,
          onboardingDismissed: s.onboardingDismissed,
        }),
        { sandboxed: false },
      ),
      merge: (persisted, current) => {
        const parsed = PersistedSettingsSchema.safeParse(persisted ?? {});
        if (!parsed.success) return current;
        return {
          ...current,
          ...parsed.data,
          models: { ...defaultModels, ...parsed.data.models },
        };
      },
    },
  ),
);

/** Whether the selected provider can be used right now (key stored, or keyless). */
export function isProviderReady(state: Pick<SettingsState, "provider" | "storedKeys">): boolean {
  return !PROVIDERS[state.provider].requiresKey || state.storedKeys.includes(state.provider);
}
