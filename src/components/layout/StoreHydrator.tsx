"use client";

import { listStoredProviders } from "@/lib/crypto/keystore";
import { useAnalysisStore } from "@/stores/analysisStore";
import { useMedsStore } from "@/stores/medsStore";
import { usePrnStore } from "@/stores/prnStore";
import { useProfileStore } from "@/stores/profileStore";
import { useSettingsStore } from "@/stores/settingsStore";
import { useUIStore } from "@/stores/uiStore";
import { useWalletStore } from "@/stores/walletStore";
import { useEffect } from "react";

/** Rehydrates persisted stores after mount so SSR output and first render match. */
export function StoreHydrator() {
  useEffect(() => {
    void Promise.all([
      useMedsStore.persist.rehydrate(),
      useProfileStore.persist.rehydrate(),
      useSettingsStore.persist.rehydrate(),
      useAnalysisStore.persist.rehydrate(),
      useWalletStore.persist.rehydrate(),
      usePrnStore.persist.rehydrate(),
    ]).finally(() => {
      useSettingsStore.getState().setStoredKeys(listStoredProviders());
      useUIStore.getState().setHydrated();
    });
  }, []);
  return null;
}
