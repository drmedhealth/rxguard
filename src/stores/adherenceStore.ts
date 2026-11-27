import type { AdherenceRecord, DoseStatus } from "@/domain/schemas";
import {
  buildRecord,
  clearAdherence,
  clearDose,
  loadAdherence,
  putRecord,
} from "@/features/schedule/lib/adherenceRepo";
import { doseId } from "@/features/schedule/lib/schedule";
import { create } from "zustand";
import { isDemoSandbox } from "./demoStore";

interface AdherenceState {
  records: AdherenceRecord[];
  loaded: boolean;
  error: string | null;
  load: () => Promise<void>;
  mark: (date: string, medId: string, time: string, status: DoseStatus) => Promise<void>;
  unmark: (date: string, medId: string, time: string) => Promise<void>;
  clearAll: () => Promise<void>;
  /** Demo sandbox: start from an empty, memory-only history. */
  enterSandbox: () => void;
  /** Leave the sandbox and reload the user's history from IndexedDB. */
  exitSandbox: () => Promise<void>;
}

/**
 * In-memory mirror of the IndexedDB adherence history. While the demo sandbox
 * is active, changes stay in memory and never reach IndexedDB.
 */
export const useAdherenceStore = create<AdherenceState>()((set, get) => ({
  records: [],
  loaded: false,
  error: null,
  load: async () => {
    if (isDemoSandbox()) return;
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
    const record = buildRecord(date, medId, time, status);
    if (!isDemoSandbox()) await putRecord(record);
    set({ records: [...get().records.filter((r) => r.id !== record.id), record] });
  },
  unmark: async (date, medId, time) => {
    const id = doseId(date, medId, time);
    if (!isDemoSandbox()) await clearDose(id);
    set({ records: get().records.filter((r) => r.id !== id) });
  },
  clearAll: async () => {
    if (!isDemoSandbox()) await clearAdherence();
    set({ records: [] });
  },
  enterSandbox: () => set({ records: [], loaded: true, error: null }),
  exitSandbox: async () => {
    set({ records: [], loaded: false });
    await get().load();
  },
}));
