import {
  type Effort,
  EffortSchema,
  PROVIDER_IDS,
  type ProviderId,
  ProviderIdSchema,
  type Quality,
  QualitySchema,
  type UnitSystem,
  UnitSystemSchema,
} from "@/domain/schemas";
import { PROVIDERS } from "@/lib/ai/providers";
import { browserLocales, defaultUnitSystem } from "@/lib/units";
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
  /** Absent in settings saved before units existed; filled from the locale. */
  units: UnitSystemSchema.optional().catch(undefined),
});

/**
 * Pure: settings as saved in localStorage (any older shape) merged into the
 * current state. A missing units preference defaults from the browser locale.
 */
export function mergePersistedSettings<T extends { models: Record<ProviderId, string> }>(
  persisted: unknown,
  current: T,
  locales: readonly string[] | undefined,
): T & { units: UnitSystem } {
  const parsed = PersistedSettingsSchema.safeParse(persisted ?? {});
  const units = (parsed.success ? parsed.data.units : undefined) ?? defaultUnitSystem(locales);
  if (!parsed.success) return { ...current, units };
  return {
    ...current,
    ...parsed.data,
    units,
    models: { ...defaultModels, ...parsed.data.models },
  };
}

interface SettingsState {
  provider: ProviderId;
  models: Record<ProviderId, string>;
  ollamaBaseUrl: string;
  effort: Effort;
  quality: Quality;
  remindersEnabled: boolean;
  /** The first-run guide was closed. */
  onboardingDismissed: boolean;
  /** Body-measurement units for entry and display (values are stored in metric). */
  units: UnitSystem;
  /** Providers with an encrypted key on this device (not persisted; read from the keystore). */
  storedKeys: ProviderId[];
  setProvider: (provider: ProviderId) => void;
  setModel: (provider: ProviderId, model: string) => void;
  setOllamaBaseUrl: (url: string) => void;
  setEffort: (effort: Effort) => void;
  setQuality: (quality: Quality) => void;
  setRemindersEnabled: (enabled: boolean) => void;
  setOnboardingDismissed: (dismissed: boolean) => void;
  setUnits: (units: UnitSystem) => void;
  setStoredKeys: (providers: ProviderId[]) => void;
  /** Restores a provider's model (and Ollama URL / Anthropic effort) to the defaults. Keys are kept. */
  resetProviderDefaults: (provider: ProviderId) => void;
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
  | "units"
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
      // Replaced on hydration by the saved preference or the locale default.
      units: "metric",
      storedKeys: [],
      setProvider: (provider) => set({ provider }),
      setModel: (provider, model) => set((s) => ({ models: { ...s.models, [provider]: model } })),
      setOllamaBaseUrl: (ollamaBaseUrl) => set({ ollamaBaseUrl }),
      setEffort: (effort) => set({ effort }),
      setQuality: (quality) => set({ quality }),
      setRemindersEnabled: (remindersEnabled) => set({ remindersEnabled }),
      setOnboardingDismissed: (onboardingDismissed) => set({ onboardingDismissed }),
      setUnits: (units) => set({ units }),
      setStoredKeys: (storedKeys) => set({ storedKeys }),
      resetProviderDefaults: (provider) =>
        set((s) => ({
          models: { ...s.models, [provider]: PROVIDERS[provider].defaultModel },
          ...(provider === "ollama"
            ? { ollamaBaseUrl: PROVIDERS.ollama.defaultBaseUrl ?? "" }
            : {}),
          ...(provider === "anthropic" ? { effort: "medium" as const } : {}),
        })),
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
          units: s.units,
        }),
        { sandboxed: false },
      ),
      merge: (persisted, current) => mergePersistedSettings(persisted, current, browserLocales()),
    },
  ),
);

/** Whether the selected provider can be used right now (key stored, or keyless). */
export function isProviderReady(state: Pick<SettingsState, "provider" | "storedKeys">): boolean {
  return !PROVIDERS[state.provider].requiresKey || state.storedKeys.includes(state.provider);
}
