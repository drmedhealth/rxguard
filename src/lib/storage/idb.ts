/**
 * Minimal promise wrapper around IndexedDB.
 *
 * One database, `rxguard`, holds three object stores:
 * - `keys`: the device AES-GCM CryptoKey used to encrypt API keys
 * - `cache`: TTL cache for RxNav / openFDA responses
 * - `adherence`: dose check-off history
 */
export const DB_NAME = "rxguard";
export const DB_VERSION = 1;
export const STORES = ["keys", "cache", "adherence"] as const;
export type StoreName = (typeof STORES)[number];

let dbPromise: Promise<IDBDatabase> | null = null;

export function isIndexedDBAvailable(): boolean {
  return typeof indexedDB !== "undefined";
}

export function openDB(): Promise<IDBDatabase> {
  if (!isIndexedDBAvailable()) {
    return Promise.reject(new Error("IndexedDB is not available in this browser"));
  }
  dbPromise ??= new Promise<IDBDatabase>((resolve, reject) => {
    const request = indexedDB.open(DB_NAME, DB_VERSION);
    request.onupgradeneeded = () => {
      const db = request.result;
      for (const name of STORES) {
        if (!db.objectStoreNames.contains(name)) db.createObjectStore(name);
      }
    };
    request.onsuccess = () => {
      const db = request.result;
      db.onversionchange = () => {
        db.close();
        dbPromise = null;
      };
      resolve(db);
    };
    request.onerror = () => {
      dbPromise = null;
      reject(request.error ?? new Error("Could not open IndexedDB"));
    };
  });
  return dbPromise;
}

/** Runs one request in its own transaction and resolves once the transaction commits. */
async function run<T>(
  store: StoreName,
  mode: IDBTransactionMode,
  makeRequest: (objectStore: IDBObjectStore) => IDBRequest<T>,
): Promise<T> {
  const db = await openDB();
  return new Promise<T>((resolve, reject) => {
    const tx = db.transaction(store, mode);
    const request = makeRequest(tx.objectStore(store));
    tx.oncomplete = () => resolve(request.result);
    tx.onerror = () =>
      reject(tx.error ?? request.error ?? new Error("IndexedDB transaction failed"));
    tx.onabort = () => reject(tx.error ?? new Error("IndexedDB transaction aborted"));
  });
}

export function idbGet<T>(store: StoreName, key: string): Promise<T | undefined> {
  return run(store, "readonly", (s) => s.get(key) as IDBRequest<T | undefined>);
}

export async function idbSet(store: StoreName, key: string, value: unknown): Promise<void> {
  await run(store, "readwrite", (s) => s.put(value, key));
}

export async function idbDelete(store: StoreName, key: string): Promise<void> {
  await run(store, "readwrite", (s) => s.delete(key));
}

export function idbGetAll<T>(store: StoreName): Promise<T[]> {
  return run(store, "readonly", (s) => s.getAll() as IDBRequest<T[]>);
}

export async function idbClear(store: StoreName): Promise<void> {
  await run(store, "readwrite", (s) => s.clear());
}

/** Closes the connection (if open) and deletes the whole database. */
export async function deleteDatabase(): Promise<void> {
  if (!isIndexedDBAvailable()) return;
  const pending = dbPromise;
  dbPromise = null;
  if (pending) {
    try {
      (await pending).close();
    } catch {
      // The connection never opened; nothing to close.
    }
  }
  await new Promise<void>((resolve, reject) => {
    const request = indexedDB.deleteDatabase(DB_NAME);
    request.onsuccess = () => resolve();
    request.onerror = () => reject(request.error ?? new Error("Could not delete IndexedDB"));
    // Another tab holds the database open; it is deleted once that tab closes.
    request.onblocked = () => resolve();
  });
}
