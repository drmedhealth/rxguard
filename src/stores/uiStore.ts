import { create } from "zustand";

export const TABS = ["meds", "interactions", "schedule", "profile", "card"] as const;
export type TabId = (typeof TABS)[number];

export const TAB_LABEL: Record<TabId, string> = {
  meds: "Medications",
  interactions: "Interactions",
  schedule: "Schedule",
  profile: "Profile",
  card: "Wallet card & tips",
};

interface UIState {
  hydrated: boolean;
  tab: TabId;
  settingsOpen: boolean;
  paletteOpen: boolean;
  /** Pair or medication highlighted in the interaction graph and list. */
  selectedPair: string | null;
  setHydrated: () => void;
  setTab: (tab: TabId) => void;
  setSettingsOpen: (open: boolean) => void;
  setPaletteOpen: (open: boolean) => void;
  setSelectedPair: (key: string | null) => void;
}

export const useUIStore = create<UIState>()((set) => ({
  hydrated: false,
  tab: "meds",
  settingsOpen: false,
  paletteOpen: false,
  selectedPair: null,
  setHydrated: () => set({ hydrated: true }),
  setTab: (tab) => set({ tab }),
  setSettingsOpen: (settingsOpen) => set({ settingsOpen }),
  setPaletteOpen: (paletteOpen) => set({ paletteOpen }),
  setSelectedPair: (selectedPair) => set({ selectedPair }),
}));

/** Selects a workspace tab and scrolls the workspace into view. */
export function navigateToTab(tab: TabId): void {
  useUIStore.getState().setTab(tab);
  if (typeof document !== "undefined") {
    requestAnimationFrame(() =>
      document.getElementById("workspace")?.scrollIntoView({ block: "start" }),
    );
  }
}
