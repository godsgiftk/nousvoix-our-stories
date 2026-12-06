import type { OfflineVaultEntry } from '../types/platform';

const DB_NAME = 'nousvoix_offline_vault';
const DB_VERSION = 1;
const STORE_NAME = 'books';

function openVaultDb(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    if (typeof window === 'undefined' || !('indexedDB' in window)) {
      reject(new Error('Offline storage is unavailable in this browser.'));
      return;
    }
    const request = window.indexedDB.open(DB_NAME, DB_VERSION);
    request.onupgradeneeded = () => {
      const db = request.result;
      if (!db.objectStoreNames.contains(STORE_NAME)) {
        const store = db.createObjectStore(STORE_NAME, { keyPath: 'key' });
        store.createIndex('uid', 'uid', { unique: false });
      }
    };
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error ?? new Error('Failed to open Offline Vault.'));
  });
}

export async function saveOfflineEntry(entry: OfflineVaultEntry): Promise<void> {
  const db = await openVaultDb();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(STORE_NAME, 'readwrite');
    tx.objectStore(STORE_NAME).put(entry);
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error ?? new Error('Failed to save offline copy.'));
  });
}

export async function getOfflineEntry(uid: string, bookId: string): Promise<OfflineVaultEntry | null> {
  const db = await openVaultDb();
  const key = `${uid}:${bookId}`;
  return new Promise((resolve, reject) => {
    const tx = db.transaction(STORE_NAME, 'readonly');
    const req = tx.objectStore(STORE_NAME).get(key);
    req.onsuccess = () => resolve((req.result as OfflineVaultEntry | undefined) ?? null);
    req.onerror = () => reject(req.error ?? new Error('Failed to read offline copy.'));
  });
}

export async function listOfflineEntries(uid: string): Promise<OfflineVaultEntry[]> {
  const db = await openVaultDb();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(STORE_NAME, 'readonly');
    const idx = tx.objectStore(STORE_NAME).index('uid');
    const req = idx.getAll(uid);
    req.onsuccess = () => resolve((req.result as OfflineVaultEntry[]) ?? []);
    req.onerror = () => reject(req.error ?? new Error('Failed to list offline library.'));
  });
}

export async function removeOfflineEntry(uid: string, bookId: string): Promise<void> {
  const db = await openVaultDb();
  const key = `${uid}:${bookId}`;
  return new Promise((resolve, reject) => {
    const tx = db.transaction(STORE_NAME, 'readwrite');
    tx.objectStore(STORE_NAME).delete(key);
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error ?? new Error('Failed to remove offline copy.'));
  });
}
