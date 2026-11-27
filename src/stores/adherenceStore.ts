import type { AdherenceRecord, DoseStatus } from "@/domain/schemas";
import {
  clearAdherence,
  clearDose,
  loadAdherence,
  recordDose,
} from "@/features/schedule/lib/adherenceRepo";
import { doseId } from "@/features/schedule/lib/schedule";
import { create } from "zustand";

interface AdherenceState {
  records: AdherenceRecord[];
  loaded: boolean;
  error: string | null;
  load: () => Promise<void>;
  mark: (date: string, medId: string, time: string, status: DoseStatus) => Promise<void>;
  unmark: (date: string, medId: string, time: string) => Promise<void>;
  clearAll: () => Promise<void>;
}

/** In-memory mirror of the IndexedDB adherence history. */
export const useAdherenceStore = create<AdherenceState>()((set, get) => ({
  records: [],
  loaded: false,
  error: null,
  load: async () => {
    try {
      set({ records: await loadAdherence(), loaded: true, error: null });
    } catch (error) {
      set({
        loaded: true,
        error: error instanceof Error ? error.message : "Could not read history",
      });
    }
  },
  mark: async (date, medId, time, status) => {
    const record = await recordDose(date, medId, time, status);
    set({ records: [...get().records.filter((r) => r.id !== record.id), record] });
  },
  unmark: async (date, medId, time) => {
    const id = doseId(date, medId, time);
    await clearDose(id);
    set({ records: get().records.filter((r) => r.id !== id) });
  },
  clearAll: async () => {
    await clearAdherence();
    set({ records: [] });
  },
}));
