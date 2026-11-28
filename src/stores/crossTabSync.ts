import { KEYS_STORAGE_KEY, listStoredProviders } from "@/lib/crypto/keystore";
import { useAnalysisStore } from "./analysisStore";
import { isDemoSandbox } from "./demoStore";
import { useMedsStore } from "./medsStore";
import { usePrnStore } from "./prnStore";
import { useProfileStore } from "./profileStore";
import { useSettingsStore } from "./settingsStore";
import { useWalletStore } from "./walletStore";

interface PersistedStore {
  persist: { getOptions: () => { name?: string }; rehydrate: () => Promise<void> | void };
}

/** User-data stores. They hold sample data while the demo sandbox is active. */
const SANDBOXED: PersistedStore[] = [
  useMedsStore,
  useProfileStore,
  useAnalysisStore,
  useWalletStore,
  usePrnStore,
];

const nameOf = (store: PersistedStore) => store.persist.getOptions().name;

export type StorageEventAction = "ignore" | "reload-page" | "sync";

/**
 * Applies a `storage` event from another tab so every open tab shows the same
 * data. Without this, a stale tab overwrites changes made in another tab the
 * next time it saves (e.g. a medication added in tab B vanishes when tab A adds
 * one). Returns what was done, for tests.
 */
export async function applyStorageEvent(
  key: string | null,
  newValue: string | null,
  reloadPage: () => void = () => window.location.reload(),
): Promise<StorageEventAction> {
  const stores = [...SANDBOXED, useSettingsStore];
  const known = key === null || key === KEYS_STORAGE_KEY || stores.some((s) => nameOf(s) === key);
  if (!known) return "ignore";

  // "Delete all my data" in another tab removes the keys and reloads that tab;
  // start this one fresh too rather than keep (and later re-save) the deleted data.
  if (newValue === null && key !== KEYS_STORAGE_KEY) {
    reloadPage();
    return "reload-page";
  }

  const targets = [
    // The demo sandbox shows sample data; the user's data is reloaded when it exits.
    ...(isDemoSandbox() ? [] : SANDBOXED),
    useSettingsStore,
  ].filter((s) => nameOf(s) === key);
  await Promise.all(targets.map((s) => s.persist.rehydrate()));
  useSettingsStore.getState().setStoredKeys(listStoredProviders());
  return "sync";
}

/** Starts listening for changes made in other tabs. Returns the unsubscribe function. */
export function startCrossTabSync(): () => void {
  const onStorage = (event: StorageEvent) => {
    if (event.storageArea !== localStorage) return;
    void applyStorageEvent(event.key, event.newValue);
  };
  window.addEventListener("storage", onStorage);
  return () => window.removeEventListener("storage", onStorage);
}
