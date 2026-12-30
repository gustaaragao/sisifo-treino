import AsyncStorage from '@react-native-async-storage/async-storage';

import {
  MAX_SNAPSHOTS,
  STORAGE_SNAPSHOTS_KEY,
  STORAGE_STATE_KEY
} from '@/core/constants';
import type { AppState, SnapshotEntry } from '@/types/models';
import { uid } from '@/utils/id';

export interface KeyValueAdapter {
  getItem(key: string): Promise<string | null>;
  setItem(key: string, value: string): Promise<void>;
  removeItem(key: string): Promise<void>;
}

let adapter: KeyValueAdapter = AsyncStorage;

export function setStorageAdapter(customAdapter: KeyValueAdapter): void {
  adapter = customAdapter;
}

export function resetStorageAdapter(): void {
  adapter = AsyncStorage;
}

export function getStorageAdapter(): KeyValueAdapter {
  return adapter;
}

function safeClone<T>(value: T): T {
  return JSON.parse(JSON.stringify(value)) as T;
}

function buildSnapshotEntry(
  state: AppState,
  reason = 'manual',
  label = 'Ponto de restauração'
): SnapshotEntry {
  return {
    id: uid('snap'),
    createdAt: new Date().toISOString(),
    reason,
    label,
    stats: {
      plansCount: Array.isArray(state.plans) ? state.plans.length : 0,
      sessionsCount: Array.isArray(state.sessions) ? state.sessions.length : 0,
      bodyMetricsCount: Array.isArray(state.bodyMetrics) ? state.bodyMetrics.length : 0,
      hasActiveSession: Boolean(state.activeSession)
    },
    state: safeClone(state)
  };
}

class StorageService {
  async save(state: AppState): Promise<void> {
    try {
      await adapter.setItem(STORAGE_STATE_KEY, JSON.stringify(state));
    } catch {
      // Falha silenciosa para nunca quebrar a UI em caso de restrição de disco
    }
  }

  async load(): Promise<Partial<AppState> | null> {
    try {
      const raw = await adapter.getItem(STORAGE_STATE_KEY);
      if (!raw) return null;
      return JSON.parse(raw) as Partial<AppState>;
    } catch {
      return null;
    }
  }

  async getRawItem(key: string): Promise<string | null> {
    try {
      return await adapter.getItem(key);
    } catch {
      return null;
    }
  }

  async setRawItem(key: string, value: string): Promise<void> {
    try {
      await adapter.setItem(key, value);
    } catch {}
  }

  async removeRawItem(key: string): Promise<void> {
    try {
      await adapter.removeItem(key);
    } catch {}
  }

  async listSnapshots(): Promise<SnapshotEntry[]> {
    try {
      const raw = await adapter.getItem(STORAGE_SNAPSHOTS_KEY);
      if (!raw) return [];
      const parsed = JSON.parse(raw);
      if (!Array.isArray(parsed)) return [];
      return parsed
        .filter((s): s is SnapshotEntry => Boolean(s && typeof s === 'object' && s.id && s.state))
        .sort((a, b) => String(b.createdAt).localeCompare(String(a.createdAt)));
    } catch {
      return [];
    }
  }

  async saveSnapshot(
    state: AppState,
    { reason = 'manual', label = 'Ponto de restauração' }: { reason?: string; label?: string } = {}
  ): Promise<SnapshotEntry | null> {
    try {
      const entry = buildSnapshotEntry(state, reason, label);
      const existing = await this.listSnapshots();
      const next = [entry, ...existing.filter((s) => s.id !== entry.id)].slice(0, MAX_SNAPSHOTS);
      await adapter.setItem(STORAGE_SNAPSHOTS_KEY, JSON.stringify(next));
      return entry;
    } catch {
      return null;
    }
  }

  async importSnapshots(entries: SnapshotEntry[]): Promise<void> {
    try {
      const existing = await this.listSnapshots();
      const seen = new Set(existing.map((s) => s.id));
      const merged = [
        ...existing,
        ...entries.filter((s) => s && s.id && s.state && !seen.has(s.id))
      ]
        .sort((a, b) => String(b.createdAt).localeCompare(String(a.createdAt)))
        .slice(0, MAX_SNAPSHOTS);
      await adapter.setItem(STORAGE_SNAPSHOTS_KEY, JSON.stringify(merged));
    } catch {}
  }

  async getSnapshot(id: string): Promise<SnapshotEntry | null> {
    const list = await this.listSnapshots();
    return list.find((s) => s.id === id) || null;
  }

  async clearAll({ keepSnapshots = true }: { keepSnapshots?: boolean } = {}): Promise<void> {
    try {
      await adapter.removeItem(STORAGE_STATE_KEY);
      if (!keepSnapshots) {
        await adapter.removeItem(STORAGE_SNAPSHOTS_KEY);
      }
    } catch {}
  }
}

export const storage = new StorageService();
