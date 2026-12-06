import { APP_STORAGE_KEY, IDB_KEY, IDB_NAME, IDB_STORE, LEGACY_STORAGE_KEY } from './constants.js';

/**
 * Camada de persistência resiliente:
 * - IndexedDB como armazenamento principal (maior capacidade)
 * - localStorage como espelho síncrono e fallback (evita perda em fechamento abrupto)
 */
class LocalStorageAdapter {
  constructor() {
    this.dbPromise = null;
  }

  openDB() {
    if (this.dbPromise) return this.dbPromise;
    this.dbPromise = new Promise((resolve) => {
      if (typeof indexedDB === 'undefined') {
        resolve(null);
        return;
      }
      try {
        const req = indexedDB.open(IDB_NAME, 1);
        req.onupgradeneeded = (ev) => {
          const db = ev.target.result;
          if (!db.objectStoreNames.contains(IDB_STORE)) {
            db.createObjectStore(IDB_STORE);
          }
        };
        req.onsuccess = () => resolve(req.result);
        req.onerror = () => resolve(null);
      } catch {
        resolve(null);
      }
    });
    return this.dbPromise;
  }

  async load() {
    try {
      const db = await this.openDB();
      if (db) {
        const fromIdb = await new Promise((resolve) => {
          try {
            const tx = db.transaction(IDB_STORE, 'readonly');
            const req = tx.objectStore(IDB_STORE).get(IDB_KEY);
            req.onsuccess = () => resolve(req.result || null);
            req.onerror = () => resolve(null);
          } catch {
            resolve(null);
          }
        });
        if (fromIdb && typeof fromIdb === 'object') return fromIdb;
      }
    } catch {
      // Fallback para localStorage abaixo
    }

    try {
      const raw = localStorage.getItem(APP_STORAGE_KEY) || localStorage.getItem(LEGACY_STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (parsed && typeof parsed === 'object') return parsed;
      }
    } catch {
      // Storage indisponível
    }
    return null;
  }

  save(data) {
    try {
      localStorage.setItem(APP_STORAGE_KEY, JSON.stringify(data));
    } catch {
      // Quota excedida ou navegação privada restrita
    }

    this.openDB().then((db) => {
      if (!db) return;
      try {
        const tx = db.transaction(IDB_STORE, 'readwrite');
        tx.objectStore(IDB_STORE).put(data, IDB_KEY);
      } catch {
        // Silencia falha secundária
      }
    });
  }

  async clearAll() {
    try {
      localStorage.removeItem(APP_STORAGE_KEY);
      localStorage.removeItem(LEGACY_STORAGE_KEY);
    } catch {}

    try {
      const db = await this.openDB();
      if (db) {
        await new Promise((resolve) => {
          try {
            const tx = db.transaction(IDB_STORE, 'readwrite');
            const req = tx.objectStore(IDB_STORE).delete(IDB_KEY);
            req.onsuccess = () => resolve();
            req.onerror = () => resolve();
          } catch {
            resolve();
          }
        });
      }
    } catch {}
  }
}

export const storage = new LocalStorageAdapter();
