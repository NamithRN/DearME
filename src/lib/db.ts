/** Minimal promise wrapper around IndexedDB. Only ciphertext and key-wrapping metadata are stored here. */
import type { Sealed } from "./crypto";

const DB_NAME = "dearme";
const DB_VERSION = 1;

export interface StoredItem extends Sealed {
  id: string;
  collection: string;
  updatedAt: number;
}

export interface MetaRecord<T = unknown> {
  key: string;
  value: T;
}

let dbPromise: Promise<IDBDatabase> | null = null;

function open(): Promise<IDBDatabase> {
  if (!dbPromise) {
    dbPromise = new Promise((resolve, reject) => {
      if (!("indexedDB" in window)) return reject(new Error("IndexedDB is not available in this browser."));
      const req = indexedDB.open(DB_NAME, DB_VERSION);
      req.onupgradeneeded = () => {
        const db = req.result;
        if (!db.objectStoreNames.contains("meta")) db.createObjectStore("meta", { keyPath: "key" });
        if (!db.objectStoreNames.contains("items")) {
          const s = db.createObjectStore("items", { keyPath: "id" });
          s.createIndex("collection", "collection");
        }
      };
      req.onsuccess = () => resolve(req.result);
      req.onerror = () => reject(req.error ?? new Error("Failed to open database."));
    });
  }
  return dbPromise;
}

function wrap<T>(req: IDBRequest<T>): Promise<T> {
  return new Promise((resolve, reject) => {
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}

function done(tx: IDBTransaction): Promise<void> {
  return new Promise((resolve, reject) => {
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error);
    tx.onabort = () => reject(tx.error ?? new Error("Transaction aborted"));
  });
}

export async function getMeta<T>(key: string): Promise<T | undefined> {
  const db = await open();
  const rec = await wrap<MetaRecord<T> | undefined>(db.transaction("meta").objectStore("meta").get(key));
  return rec?.value;
}

export async function setMeta<T>(key: string, value: T): Promise<void> {
  const db = await open();
  const tx = db.transaction("meta", "readwrite");
  tx.objectStore("meta").put({ key, value });
  await done(tx);
}

export async function getAllItems(): Promise<StoredItem[]> {
  const db = await open();
  return wrap<StoredItem[]>(db.transaction("items").objectStore("items").getAll());
}

export async function putItem(item: StoredItem): Promise<void> {
  const db = await open();
  const tx = db.transaction("items", "readwrite");
  tx.objectStore("items").put(item);
  await done(tx);
}

export async function putItems(items: StoredItem[]): Promise<void> {
  const db = await open();
  const tx = db.transaction("items", "readwrite");
  items.forEach((i) => tx.objectStore("items").put(i));
  await done(tx);
}

export async function deleteItem(id: string): Promise<void> {
  const db = await open();
  const tx = db.transaction("items", "readwrite");
  tx.objectStore("items").delete(id);
  await done(tx);
}

/** Atomically replace everything (used by backup restore). */
export async function replaceAll(meta: MetaRecord[], items: StoredItem[]): Promise<void> {
  const db = await open();
  const tx = db.transaction(["meta", "items"], "readwrite");
  tx.objectStore("meta").clear();
  tx.objectStore("items").clear();
  meta.forEach((m) => tx.objectStore("meta").put(m));
  items.forEach((i) => tx.objectStore("items").put(i));
  await done(tx);
}

export async function clearAll(): Promise<void> {
  const db = await open();
  const tx = db.transaction(["meta", "items"], "readwrite");
  tx.objectStore("meta").clear();
  tx.objectStore("items").clear();
  await done(tx);
}

export async function getAllMeta(): Promise<MetaRecord[]> {
  const db = await open();
  return wrap<MetaRecord[]>(db.transaction("meta").objectStore("meta").getAll());
}
