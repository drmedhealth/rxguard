import { createJSONStorage, type PersistOptions } from "zustand/middleware";

/**
 * Shared persist options. Hydration is skipped at creation time and triggered
 * from `StoreHydrator` after mount, so the statically exported HTML and the
 * first client render always match.
 */
export function persistOptions<T, P = Partial<T>>(
  name: string,
  version: number,
  partialize?: (state: T) => P,
): PersistOptions<T, P> {
  return {
    name: `rxguard.${name}`,
    version,
    storage: createJSONStorage(() => localStorage),
    skipHydration: true,
    ...(partialize ? { partialize } : {}),
  };
}
