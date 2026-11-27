import { idbDelete, idbGet, idbSet, isIndexedDBAvailable } from "./idb";

interface CacheEntry<T> {
  value: T;
  expiresAt: number;
}

export const DAY_MS = 24 * 60 * 60 * 1000;

/**
 * Returns a cached value if it is still fresh, otherwise runs `load`, stores
 * the result with the given TTL and returns it. Cache failures never break the
 * caller: IndexedDB errors fall through to a live load.
 */
export async function cached<T>(
  key: string,
  ttlMs: number,
  load: () => Promise<T>,
  now: () => number = Date.now,
): Promise<T> {
  const useCache = isIndexedDBAvailable();
  if (useCache) {
    try {
      const entry = await idbGet<CacheEntry<T>>("cache", key);
      if (entry && entry.expiresAt > now()) return entry.value;
      if (entry) await idbDelete("cache", key);
    } catch (error) {
      console.warn("[cache] read failed", error);
    }
  }
  const value = await load();
  if (useCache) {
    try {
      const entry: CacheEntry<T> = { value, expiresAt: now() + ttlMs };
      await idbSet("cache", key, entry);
    } catch (error) {
      console.warn("[cache] write failed", error);
    }
  }
  return value;
}
