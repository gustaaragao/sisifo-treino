import { NativeModules, Platform } from 'react-native';

import {
  LEGACY_MIGRATION_FLAG_KEY,
  REST_TIMER_STORAGE_KEY
} from '@/core/constants';
import { storage } from '@/core/storage';
import type { AppState, LegacyMigrationPayload } from '@/types/models';

export interface LegacyMigratorBridge {
  extractLegacyData(): Promise<string | null>;
}

export interface LegacyMigrationResult {
  migrated: boolean;
  source: 'indexeddb' | 'localstorage' | 'legacy_localstorage' | 'none' | 'skipped' | 'error';
  state?: AppState;
  snapshotsImported: number;
}

function getNativeMigrator(): LegacyMigratorBridge | null {
  if (Platform.OS !== 'android') return null;
  const mod = NativeModules.SisifoLegacyMigrator as LegacyMigratorBridge | undefined;
  return mod && typeof mod.extractLegacyData === 'function' ? mod : null;
}

/**
 * Executa migração silenciosa única da v1.x (Android WebView com IndexedDB/localStorage)
 * para o armazenamento nativo AsyncStorage da v2.0.0 (React Native).
 *
 * Garantias:
 * - Idempotente (roda apenas uma vez via flag `@sisifo/v2_legacy_migrated`).
 * - Nunca sobrescreve dados v2 já existentes no AsyncStorage.
 * - No iOS ou em instalações limpas, é um no-op seguro.
 */
export async function runLegacyWebViewMigrationIfNeeded(
  normalizeFn: (raw: Partial<AppState> | null | undefined) => AppState,
  options: { bridge?: LegacyMigratorBridge | null; forcePlatformAndroid?: boolean } = {}
): Promise<LegacyMigrationResult> {
  const alreadyMigrated = await storage.getRawItem(LEGACY_MIGRATION_FLAG_KEY);
  if (alreadyMigrated === '1') {
    return { migrated: false, source: 'skipped', snapshotsImported: 0 };
  }

  const existingV2 = await storage.load();
  if (existingV2 && Array.isArray(existingV2.plans) && existingV2.plans.length > 0) {
    await storage.setRawItem(LEGACY_MIGRATION_FLAG_KEY, '1');
    return { migrated: false, source: 'skipped', snapshotsImported: 0 };
  }

  const isAndroid = options.forcePlatformAndroid ?? Platform.OS === 'android';
  if (!isAndroid) {
    await storage.setRawItem(LEGACY_MIGRATION_FLAG_KEY, '1');
    return { migrated: false, source: 'skipped', snapshotsImported: 0 };
  }

  const bridge = options.bridge !== undefined ? options.bridge : getNativeMigrator();
  if (!bridge) {
    return { migrated: false, source: 'none', snapshotsImported: 0 };
  }

  try {
    const rawJson = await bridge.extractLegacyData();
    if (!rawJson || !rawJson.trim()) {
      await storage.setRawItem(LEGACY_MIGRATION_FLAG_KEY, '1');
      return { migrated: false, source: 'none', snapshotsImported: 0 };
    }

    const payload = JSON.parse(rawJson) as LegacyMigrationPayload;
    const snapshots = Array.isArray(payload.snapshots) ? payload.snapshots : [];

    if (!payload.state || typeof payload.state !== 'object') {
      await storage.setRawItem(LEGACY_MIGRATION_FLAG_KEY, '1');
      return { migrated: false, source: 'none', snapshotsImported: 0 };
    }

    const normalized = normalizeFn(payload.state);
    await storage.save(normalized);
    await storage.saveSnapshot(normalized, {
      reason: 'v1_to_v2_migration',
      label: 'Backup automático antes da v2.0'
    });

    if (snapshots.length > 0) {
      await storage.importSnapshots(snapshots);
    }

    if (payload.restTimer && typeof payload.restTimer === 'object') {
      await storage.setRawItem(REST_TIMER_STORAGE_KEY, JSON.stringify(payload.restTimer));
    }

    await storage.setRawItem(LEGACY_MIGRATION_FLAG_KEY, '1');
    return {
      migrated: true,
      source: payload.source || 'indexeddb',
      state: normalized,
      snapshotsImported: snapshots.length
    };
  } catch {
    return { migrated: false, source: 'error', snapshotsImported: 0 };
  }
}
