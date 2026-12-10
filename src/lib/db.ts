// Minimal promise wrapper around IndexedDB. localStorage is capped at ~5MB,
// which large playlist libraries easily exceed, so track lists live here.
// Every function degrades to a no-op if IndexedDB is unavailable.

const DB_NAME = 'im-not-like-other-playlists';
const DB_VERSION = 1;
export const STORE_PLAYLIST_TRACKS = 'playlistTracks';
export const STORE_META = 'meta';

let dbPromise: Promise<IDBDatabase | null> | null = null;

const openDb = (): Promise<IDBDatabase | null> => {
  if (!dbPromise) {
    dbPromise = new Promise(resolve => {
      if (typeof indexedDB === 'undefined') return resolve(null);
      const req = indexedDB.open(DB_NAME, DB_VERSION);
      req.onupgradeneeded = () => {
        const db = req.result;
        if (!db.objectStoreNames.contains(STORE_PLAYLIST_TRACKS)) db.createObjectStore(STORE_PLAYLIST_TRACKS);
        if (!db.objectStoreNames.contains(STORE_META)) db.createObjectStore(STORE_META);
      };
      req.onsuccess = () => resolve(req.result);
      req.onerror = () => resolve(null);
    });
  }
  return dbPromise;
};

const run = async <T,>(
  store: string,
  mode: IDBTransactionMode,
  op: (s: IDBObjectStore) => IDBRequest,
): Promise<T | undefined> => {
  const db = await openDb();
  if (!db) return undefined;
  return new Promise(resolve => {
    try {
      const req = op(db.transaction(store, mode).objectStore(store));
      req.onsuccess = () => resolve(req.result as T);
      req.onerror = () => resolve(undefined);
    } catch {
      resolve(undefined);
    }
  });
};

export const idbGet = <T,>(store: string, key: string) => run<T>(store, 'readonly', s => s.get(key));
export const idbPut = (store: string, key: string, value: unknown) => run(store, 'readwrite', s => s.put(value, key));
export const idbDelete = (store: string, key: string) => run(store, 'readwrite', s => s.delete(key));
export const idbKeys = async (store: string) =>
  (await run<IDBValidKey[]>(store, 'readonly', s => s.getAllKeys())) ?? [];
export const idbClear = async () => {
  await run(STORE_PLAYLIST_TRACKS, 'readwrite', s => s.clear());
  await run(STORE_META, 'readwrite', s => s.clear());
};
