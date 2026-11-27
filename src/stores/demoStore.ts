import { create } from "zustand";

interface DemoState {
  /**
   * True while the demo sandbox is active. The sandbox swaps sample data into
   * the in-memory stores and blocks every write to persistent storage, so the
   * user's own list, profile, results and history are never touched.
   */
  active: boolean;
  setActive: (active: boolean) => void;
}

export const useDemoStore = create<DemoState>()((set) => ({
  active: false,
  setActive: (active) => set({ active }),
}));

/** Non-reactive check used by storage layers. */
export function isDemoSandbox(): boolean {
  return useDemoStore.getState().active;
}
