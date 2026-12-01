const DB_NAME = "education_os_offline_v1";
const STORE_NAME = "kv_preferences";

function openOfflineDb(): Promise<IDBDatabase | null> {
  if (typeof window === "undefined" || !("indexedDB" in window)) {
    return Promise.resolve(null);
  }
  return new Promise((resolve) => {
    const req = window.indexedDB.open(DB_NAME, 1);
    req.onupgradeneeded = () => {
      const db = req.result;
      if (!db.objectStoreNames.contains(STORE_NAME)) {
        db.createObjectStore(STORE_NAME);
      }
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => resolve(null);
  });
}

export async function saveOfflinePref(key: string, value: string): Promise<void> {
  try {
    localStorage.setItem(`eduos:${key}`, value);
  } catch {
    // ignore storage quota errors
  }
  const db = await openOfflineDb();
  if (!db) return;
  await new Promise<void>((resolve) => {
    const tx = db.transaction(STORE_NAME, "readwrite");
    tx.objectStore(STORE_NAME).put(value, key);
    tx.oncomplete = () => resolve();
    tx.onerror = () => resolve();
  });
}

export async function readOfflinePref(key: string): Promise<string | null> {
  if (typeof window === "undefined") return null;
  try {
    const fast = localStorage.getItem(`eduos:${key}`);
    if (fast) return fast;
  } catch {
    // fallback to IDB
  }
  const db = await openOfflineDb();
  if (!db) return null;
  return new Promise((resolve) => {
    const tx = db.transaction(STORE_NAME, "readonly");
    const req = tx.objectStore(STORE_NAME).get(key);
    req.onsuccess = () => resolve(typeof req.result === "string" ? req.result : null);
    req.onerror = () => resolve(null);
  });
}
