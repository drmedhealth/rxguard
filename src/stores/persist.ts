import { createJSONStorage, type PersistOptions, type StateStorage } from "zustand/middleware";
import { isDemoSandbox } from "./demoStore";

/**
 * localStorage that ignores writes while the demo sandbox is active, so sample
 * data can never overwrite the user's saved data.
 */
export const sandboxAwareStorage: StateStorage = {
  getItem: (name) => localStorage.getItem(name),
  setItem: (name, value) => {
    if (isDemoSandbox()) return;
    localStorage.setItem(name, value);
  },
  removeItem: (name) => {
    if (isDemoSandbox()) return;
    localStorage.removeItem(name);
  },
};

/**
 * Shared persist options. Hydration is skipped at creation time and triggered
 * from `StoreHydrator` after mount, so the statically exported HTML and the
 * first client render always match.
 *
 * `sandboxed` stores (user data) are not written while demo mode is active.
 */
export function persistOptions<T, P = Partial<T>>(
  name: string,
  version: number,
  partialize?: (state: T) => P,
  { sandboxed = true }: { sandboxed?: boolean } = {},
): PersistOptions<T, P> {
  return {
    name: `rxguard.${name}`,
    version,
    storage: createJSONStorage(() => (sandboxed ? sandboxAwareStorage : localStorage)),
    skipHydration: true,
    ...(partialize ? { partialize } : {}),
  };
}
