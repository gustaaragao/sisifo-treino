import {
  APP_SNAPSHOTS_FALLBACK_KEY,
  APP_STORAGE_KEY,
  IDB_KEY,
  IDB_NAME,
  IDB_SNAPSHOT_STORE,
  IDB_STORE,
  IDB_VERSION,
  LEGACY_STORAGE_KEY,
  MAX_SNAPSHOTS
} from './constants.js';

function deepCloneState(value) {
  try {
    if (typeof structuredClone === 'function') return structuredClone(value);
  } catch {}
  return JSON.parse(JSON.stringify(value));
}

function makeSnapshotRecord(state, { reason = 'manual', label = 'Ponto de restauração' } = {}) {
  const cloned = deepCloneState(state);
  const sessions = Array.isArray(cloned?.sessions) ? cloned.sessions : [];
  const plans = Array.isArray(cloned?.plans) ? cloned.plans : [];
  const lastSession = sessions[0] || null;

  return {
    id: `snap_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
    createdAt: new Date().toISOString(),
    reason,
    label,
    stats: {
      plansCount: plans.length,
      sessionsCount: sessions.length,
      lastSessionAt: lastSession ? (lastSession.finishedAt || lastSession.startedAt || null) : null
    },
    state: cloned
  };
}

function toSnapshotMeta(record) {
  return {
    id: record.id,
    createdAt: record.createdAt,
    reason: record.reason,
    label: record.label,
    stats: record.stats || { plansCount: 0, sessionsCount: 0, lastSessionAt: null }
  };
}

function readFallbackSnapshots() {
  try {
    const raw = localStorage.getItem(APP_SNAPSHOTS_FALLBACK_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

function writeFallbackSnapshots(list) {
  try {
    localStorage.setItem(APP_SNAPSHOTS_FALLBACK_KEY, JSON.stringify(list));
  } catch {
    // Se exceder quota, tenta guardar apenas os 2 mais recentes
    try {
      localStorage.setItem(APP_SNAPSHOTS_FALLBACK_KEY, JSON.stringify(list.slice(0, 2)));
    } catch {}
  }
}

/**
 * Camada de persistência resiliente:
 * - IndexedDB v2 como armazenamento principal (`kv` + `snapshots` com retenção de 8 pontos)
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
        const req = indexedDB.open(IDB_NAME, IDB_VERSION);
        req.onupgradeneeded = (ev) => {
          const db = ev.target.result;
          if (!db.objectStoreNames.contains(IDB_STORE)) {
            db.createObjectStore(IDB_STORE);
          }
          if (!db.objectStoreNames.contains(IDB_SNAPSHOT_STORE)) {
            const snapStore = db.createObjectStore(IDB_SNAPSHOT_STORE, { keyPath: 'id' });
            snapStore.createIndex('by_createdAt', 'createdAt', { unique: false });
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

  async saveSnapshot(state, { reason = 'manual', label = 'Ponto de restauração' } = {}) {
    if (!state || typeof state !== 'object') return null;
    const record = makeSnapshotRecord(state, { reason, label });

    try {
      const db = await this.openDB();
      if (db && db.objectStoreNames.contains(IDB_SNAPSHOT_STORE)) {
        await new Promise((resolve) => {
          try {
            const tx = db.transaction(IDB_SNAPSHOT_STORE, 'readwrite');
            const storeObj = tx.objectStore(IDB_SNAPSHOT_STORE);
            storeObj.put(record);

            const allReq = storeObj.getAll();
            allReq.onsuccess = () => {
              const all = (allReq.result || []).sort(
                (a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()
              );
              for (const stale of all.slice(MAX_SNAPSHOTS)) {
                storeObj.delete(stale.id);
              }
            };

            tx.oncomplete = () => resolve();
            tx.onerror = () => resolve();
          } catch {
            resolve();
          }
        });
        return toSnapshotMeta(record);
      }
    } catch {}

    // Fallback em localStorage (ex.: ambientes sem IndexedDB ou testes Node)
    const list = readFallbackSnapshots();
    list.unshift(record);
    list.sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());
    writeFallbackSnapshots(list.slice(0, MAX_SNAPSHOTS));
    return toSnapshotMeta(record);
  }

  async listSnapshots() {
    try {
      const db = await this.openDB();
      if (db && db.objectStoreNames.contains(IDB_SNAPSHOT_STORE)) {
        const items = await new Promise((resolve) => {
          try {
            const tx = db.transaction(IDB_SNAPSHOT_STORE, 'readonly');
            const req = tx.objectStore(IDB_SNAPSHOT_STORE).getAll();
            req.onsuccess = () => resolve(req.result || []);
            req.onerror = () => resolve([]);
          } catch {
            resolve([]);
          }
        });
        return items
          .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime())
          .map(toSnapshotMeta);
      }
    } catch {}

    return readFallbackSnapshots()
      .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime())
      .map(toSnapshotMeta);
  }

  async getSnapshot(id) {
    if (!id) return null;
    try {
      const db = await this.openDB();
      if (db && db.objectStoreNames.contains(IDB_SNAPSHOT_STORE)) {
        const found = await new Promise((resolve) => {
          try {
            const tx = db.transaction(IDB_SNAPSHOT_STORE, 'readonly');
            const req = tx.objectStore(IDB_SNAPSHOT_STORE).get(id);
            req.onsuccess = () => resolve(req.result || null);
            req.onerror = () => resolve(null);
          } catch {
            resolve(null);
          }
        });
        if (found) return deepCloneState(found);
      }
    } catch {}

    const found = readFallbackSnapshots().find((s) => s.id === id) || null;
    return found ? deepCloneState(found) : null;
  }

  async deleteSnapshot(id) {
    if (!id) return;
    try {
      const db = await this.openDB();
      if (db && db.objectStoreNames.contains(IDB_SNAPSHOT_STORE)) {
        await new Promise((resolve) => {
          try {
            const tx = db.transaction(IDB_SNAPSHOT_STORE, 'readwrite');
            tx.objectStore(IDB_SNAPSHOT_STORE).delete(id);
            tx.oncomplete = () => resolve();
            tx.onerror = () => resolve();
          } catch {
            resolve();
          }
        });
      }
    } catch {}

    const next = readFallbackSnapshots().filter((s) => s.id !== id);
    writeFallbackSnapshots(next);
  }

  async clearSnapshots() {
    try {
      localStorage.removeItem(APP_SNAPSHOTS_FALLBACK_KEY);
    } catch {}
    try {
      const db = await this.openDB();
      if (db && db.objectStoreNames.contains(IDB_SNAPSHOT_STORE)) {
        await new Promise((resolve) => {
          try {
            const tx = db.transaction(IDB_SNAPSHOT_STORE, 'readwrite');
            tx.objectStore(IDB_SNAPSHOT_STORE).clear();
            tx.oncomplete = () => resolve();
            tx.onerror = () => resolve();
          } catch {
            resolve();
          }
        });
      }
    } catch {}
  }

  async requestPersistence() {
    try {
      if (typeof navigator !== 'undefined' && navigator.storage?.persist) {
        return await navigator.storage.persist();
      }
    } catch {}
    return null;
  }

  async getStorageHealth() {
    const out = { persisted: null, usageBytes: null, quotaBytes: null };
    try {
      if (typeof navigator !== 'undefined' && navigator.storage) {
        if (typeof navigator.storage.persisted === 'function') {
          out.persisted = await navigator.storage.persisted();
        }
        if (typeof navigator.storage.estimate === 'function') {
          const est = await navigator.storage.estimate();
          out.usageBytes = typeof est.usage === 'number' ? est.usage : null;
          out.quotaBytes = typeof est.quota === 'number' ? est.quota : null;
        }
      }
    } catch {}
    return out;
  }

  async clearAll({ keepSnapshots = true } = {}) {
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

    if (!keepSnapshots) {
      await this.clearSnapshots();
    }
  }
}

export const storage = new LocalStorageAdapter();
