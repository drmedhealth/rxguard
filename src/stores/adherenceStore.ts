import type { AdherenceRecord, DoseStatus } from "@/domain/schemas";
import {
  buildRecord,
  clearAdherence,
  clearDose,
  loadAdherence,
  putRecord,
} from "@/features/schedule/lib/adherenceRepo";
import { doseId, migrateRecords, planTimeMigration } from "@/features/schedule/lib/schedule";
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
  /** Replaces the whole history (used by backup import). */
  replaceAll: (records: AdherenceRecord[]) => Promise<void>;
  /** Moves a medication's records to its new dose times after an edit. */
  migrateTimes: (medId: string, oldTimes: string[], newTimes: string[]) => Promise<void>;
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
  replaceAll: async (records) => {
    if (!isDemoSandbox()) {
      await clearAdherence();
      for (const record of records) await putRecord(record);
    }
    set({ records, loaded: true, error: null });
  },
  migrateTimes: async (medId, oldTimes, newTimes) => {
    const mapping = planTimeMigration(oldTimes, newTimes);
    if (mapping.size === 0) return;
    const { put, remove } = migrateRecords(get().records, medId, mapping);
    if (put.length === 0 && remove.length === 0) return;
    if (!isDemoSandbox()) {
      for (const id of remove) await clearDose(id);
      for (const record of put) await putRecord(record);
    }
    const removed = new Set(remove);
    set({ records: [...get().records.filter((r) => !removed.has(r.id)), ...put] });
  },
  enterSandbox: () => set({ records: [], loaded: true, error: null }),
  exitSandbox: async () => {
    set({ records: [], loaded: false });
    await get().load();
  },
}));
