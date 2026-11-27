/**
 * Store-facing data ownership actions: export, import and delete everything.
 */
import { loadAdherence } from "@/features/schedule/lib/adherenceRepo";
import { cancelAnalysis } from "@/features/interactions/lib/runAnalysis";
import { clearAllKeys } from "@/lib/crypto/keystore";
import { deleteDatabase } from "@/lib/storage/idb";
import { useAdherenceStore } from "@/stores/adherenceStore";
import { useAnalysisStore } from "@/stores/analysisStore";
import { useMedsStore } from "@/stores/medsStore";
import { usePrnStore } from "@/stores/prnStore";
import { useProfileStore } from "@/stores/profileStore";
import { useSettingsStore } from "@/stores/settingsStore";
import { useWalletStore } from "@/stores/walletStore";
import { type BackupData, type ImportMode, mergeBackupData } from "./backup";

/** Everything the user entered, from the stores and IndexedDB (no API keys). */
export async function collectBackupData(): Promise<BackupData> {
  const settings = useSettingsStore.getState();
  let adherence = useAdherenceStore.getState().records;
  try {
    adherence = await loadAdherence();
  } catch {
    // Fall back to the in-memory copy when IndexedDB is unavailable.
  }
  return {
    meds: useMedsStore.getState().meds,
    medsUpdatedAt: useMedsStore.getState().updatedAt,
    profile: useProfileStore.getState().profile,
    wallet: useWalletStore.getState().info,
    adherence,
    prnLog: usePrnStore.getState().doses,
    settings: {
      provider: settings.provider,
      models: settings.models,
      ollamaBaseUrl: settings.ollamaBaseUrl,
      effort: settings.effort,
      quality: settings.quality,
      remindersEnabled: settings.remindersEnabled,
      units: settings.units,
    },
  };
}

/** Writes imported data into the stores (and IndexedDB for dose history). */
export async function applyBackupData(incoming: BackupData, mode: ImportMode): Promise<void> {
  const current = await collectBackupData();
  const next = mergeBackupData(current, incoming, mode);
  cancelAnalysis();
  useMedsStore.setState({
    meds: next.meds,
    updatedAt: next.medsUpdatedAt ?? new Date().toISOString(),
  });
  useProfileStore.setState({ profile: next.profile });
  useWalletStore.setState({ info: next.wallet });
  usePrnStore.getState().replaceAll(next.prnLog);
  await useAdherenceStore.getState().replaceAll(next.adherence);
  if (mode === "replace") {
    const s = next.settings;
    const settings = useSettingsStore.getState();
    if (s.provider) settings.setProvider(s.provider);
    if (s.models)
      for (const [id, model] of Object.entries(s.models)) {
        const parsed = useSettingsStore.getState().models;
        if (id in parsed) settings.setModel(id as keyof typeof parsed, model);
      }
    if (s.ollamaBaseUrl !== undefined) settings.setOllamaBaseUrl(s.ollamaBaseUrl);
    if (s.effort) settings.setEffort(s.effort);
    if (s.quality) settings.setQuality(s.quality);
    if (s.remindersEnabled !== undefined) settings.setRemindersEnabled(s.remindersEnabled);
    // Older backups have no units preference: keep the current one.
    if (s.units) settings.setUnits(s.units);
  }
  // A previous report does not describe the imported list.
  useAnalysisStore.getState().clear();
}

/** Prefix of every localStorage key RxGuard writes (plus next-themes' "theme"). */
const LOCAL_PREFIX = "rxguard.";

/**
 * Erases everything RxGuard stored in this browser: localStorage, IndexedDB
 * (device key, cache, dose history), encrypted API keys, Cache Storage and the
 * service worker. The caller reloads the page afterwards.
 */
export async function deleteAllData(): Promise<void> {
  cancelAnalysis();
  await clearAllKeys().catch(() => undefined);
  for (const key of Object.keys(localStorage)) {
    if (key.startsWith(LOCAL_PREFIX) || key === "theme") localStorage.removeItem(key);
  }
  try {
    sessionStorage.clear();
  } catch {
    // Storage can be blocked; nothing to clear then.
  }
  await deleteDatabase().catch(() => undefined);
  if (typeof caches !== "undefined") {
    const names = await caches.keys().catch(() => [] as string[]);
    await Promise.all(names.map((name) => caches.delete(name).catch(() => false)));
  }
  if ("serviceWorker" in navigator) {
    const registrations = await navigator.serviceWorker.getRegistrations().catch(() => []);
    await Promise.all(registrations.map((r) => r.unregister().catch(() => false)));
  }
}
