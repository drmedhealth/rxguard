import { describe, expect, it } from "vitest";
import { PROVIDERS } from "@/lib/ai/providers";
import { mergePersistedSettings, useSettingsStore } from "./settingsStore";

const current = () => useSettingsStore.getState();

describe("settings units migration", () => {
  it("defaults from the locale when nothing has been saved", () => {
    expect(mergePersistedSettings(undefined, current(), ["en-US"]).units).toBe("imperial");
    expect(mergePersistedSettings(undefined, current(), ["fr-FR"]).units).toBe("metric");
  });

  it("upgrades settings saved before units existed, keeping the rest", () => {
    const saved = { provider: "openai", effort: "high", remindersEnabled: true };
    const merged = mergePersistedSettings(saved, current(), ["en-US"]);
    expect(merged).toMatchObject({
      provider: "openai",
      effort: "high",
      remindersEnabled: true,
      units: "imperial",
    });
  });

  it("keeps a saved preference regardless of locale and repairs bad values", () => {
    expect(mergePersistedSettings({ units: "metric" }, current(), ["en-US"]).units).toBe("metric");
    expect(mergePersistedSettings({ units: "imperial" }, current(), ["de-DE"]).units).toBe(
      "imperial",
    );
    expect(mergePersistedSettings({ units: "furlongs" }, current(), ["de-DE"]).units).toBe(
      "metric",
    );
  });
});

describe("resetProviderDefaults", () => {
  it("restores only that provider's model and options", () => {
    const store = useSettingsStore.getState();
    store.setModel("openai", "gpt-custom");
    store.setModel("ollama", "my-local");
    store.setOllamaBaseUrl("http://10.0.0.2:11434");
    store.setEffort("high");

    useSettingsStore.getState().resetProviderDefaults("ollama");
    let s = useSettingsStore.getState();
    expect(s.models.ollama).toBe(PROVIDERS.ollama.defaultModel);
    expect(s.ollamaBaseUrl).toBe(PROVIDERS.ollama.defaultBaseUrl);
    expect(s.models.openai).toBe("gpt-custom");
    expect(s.effort).toBe("high");

    useSettingsStore.getState().resetProviderDefaults("anthropic");
    s = useSettingsStore.getState();
    expect(s.effort).toBe("medium");
    expect(s.models.anthropic).toBe(PROVIDERS.anthropic.defaultModel);
  });
});
