import {
  LEGACY_MIGRATION_FLAG_KEY,
  LEGACY_MIGRATION_PENDING_DEFAULT_KEY,
  REST_TIMER_STORAGE_KEY
} from '@/core/constants';
import { createDefaultState } from '@/core/default-data';
import { runLegacyWebViewMigrationIfNeeded } from '@/core/legacy-migration';
import { setStorageAdapter, storage } from '@/core/storage';
import { normalizeState, store } from '@/core/store';

function createMemoryAdapter() {
  const map = new Map<string, string>();
  return {
    map,
    async getItem(k: string) { return map.get(k) ?? null; },
    async setItem(k: string, v: string) { map.set(k, v); },
    async removeItem(k: string) { map.delete(k); }
  };
}

beforeEach(() => {
  setStorageAdapter(createMemoryAdapter());
});

test('migra silenciosamente estado IndexedDB v1.x, snapshots e restTimer para AsyncStorage', async () => {
  const legacyState = createDefaultState();
  delete (legacyState.settings as { onboardingCompleted?: boolean }).onboardingCompleted;
  legacyState.sessions.push({
    id: 'sess_legacy_1',
    workoutId: 'w_push',
    workoutName: 'Push Antigo',
    startedAt: '2026-12-01T10:00:00.000Z',
    finishedAt: '2026-12-01T10:50:00.000Z',
    durationSeconds: 3000,
    unit: 'kg',
    notes: 'Salvo no APK v1.7',
    exercises: [],
    totalVolume: 2500,
    completedSets: 10,
    totalSets: 10,
    prCount: 2
  });
  legacyState.bodyMetrics.push({
    id: 'bm_1', date: '2026-12-01', weight: 78.5, unit: 'kg', notes: ''
  });

  const payload = {
    source: 'indexeddb',
    state: legacyState,
    snapshots: [{
      id: 'snap_old_1',
      createdAt: '2026-12-01T10:51:00.000Z',
      reason: 'workout_finish',
      label: 'Treino antigo',
      stats: { plansCount: 1, sessionsCount: 1, bodyMetricsCount: 1, hasActiveSession: false },
      state: legacyState
    }],
    restTimer: { active: true, paused: true, totalSeconds: 90, remainingSeconds: 45, endTime: 0, finished: false, label: 'Supino' }
  };

  const bridge = { extractLegacyData: jest.fn().mockResolvedValue(JSON.stringify(payload)) };
  const res = await runLegacyWebViewMigrationIfNeeded(normalizeState, { bridge, forcePlatformAndroid: true });

  expect(res.migrated).toBe(true);
  expect(res.source).toBe('indexeddb');
  expect(res.snapshotsImported).toBe(1);
  expect(await storage.getRawItem(LEGACY_MIGRATION_FLAG_KEY)).toBe('1');

  const saved = await storage.load();
  expect(saved?.sessions?.[0]?.workoutName).toBe('Push Antigo');
  expect(saved?.bodyMetrics?.[0]?.weight).toBe(78.5);
  expect(saved?.settings?.onboardingCompleted).toBe(true);

  const snaps = await storage.listSnapshots();
  const migSnap = snaps.find((s) => s.reason === 'v1_to_v2_migration');
  expect(migSnap).toBeDefined();
  expect((migSnap?.state.settings as { onboardingCompleted?: boolean } | undefined)?.onboardingCompleted).toBeUndefined();
  expect(snaps.some((s) => s.id === 'snap_old_1')).toBe(true);

  const savedTimer = JSON.parse((await storage.getRawItem(REST_TIMER_STORAGE_KEY)) || '{}');
  expect(savedTimer.label).toBe('Supino');
});

test('não sobrescreve dados v2 já existentes e é idempotente', async () => {
  const existingV2 = createDefaultState();
  existingV2.plans[0].name = 'Ficha Nova V2';
  await storage.save(existingV2);

  const bridge = { extractLegacyData: jest.fn() };
  const res = await runLegacyWebViewMigrationIfNeeded(normalizeState, { bridge, forcePlatformAndroid: true });
  expect(res.migrated).toBe(false);
  expect(res.source).toBe('skipped');
  expect(bridge.extractLegacyData).not.toHaveBeenCalled();

  const saved = await storage.load();
  expect(saved?.plans?.[0]?.name).toBe('Ficha Nova V2');
});

test('no iOS (não-Android) é no-op seguro e marca flag', async () => {
  const bridge = { extractLegacyData: jest.fn() };
  const res = await runLegacyWebViewMigrationIfNeeded(normalizeState, { bridge, forcePlatformAndroid: false });
  expect(res.migrated).toBe(false);
  expect(res.source).toBe('skipped');
  expect(bridge.extractLegacyData).not.toHaveBeenCalled();
  expect(await storage.getRawItem(LEGACY_MIGRATION_FLAG_KEY)).toBe('1');
});

test('erro da ponte nativa é tratado sem crash e permite nova tentativa futura', async () => {
  const bridge = { extractLegacyData: jest.fn().mockRejectedValue(new Error('timeout')) };
  const res = await runLegacyWebViewMigrationIfNeeded(normalizeState, { bridge, forcePlatformAndroid: true });
  expect(res.migrated).toBe(false);
  expect(res.source).toBe('error');
  expect(await storage.getRawItem(LEGACY_MIGRATION_FLAG_KEY)).toBeNull();
});

test('retorno null da ponte nativa (timeout/exceção) não grava flag definitiva', async () => {
  const bridge = { extractLegacyData: jest.fn().mockResolvedValue(null) };
  const res = await runLegacyWebViewMigrationIfNeeded(normalizeState, { bridge, forcePlatformAndroid: true });
  expect(res.migrated).toBe(false);
  expect(res.source).toBe('error');
  expect(await storage.getRawItem(LEGACY_MIGRATION_FLAG_KEY)).toBeNull();
});

test('tenta migrar novamente após erro mesmo com estado padrão salvo quando flag pendente está ativa', async () => {
  await storage.save(createDefaultState());
  await storage.setRawItem(LEGACY_MIGRATION_PENDING_DEFAULT_KEY, '1');

  const legacyState = createDefaultState();
  legacyState.sessions.push({
    id: 'sess_retry_1',
    workoutId: 'w_push',
    workoutName: 'Push Recuperado',
    startedAt: '2026-12-02T10:00:00.000Z',
    finishedAt: '2026-12-02T10:45:00.000Z',
    durationSeconds: 2700,
    unit: 'kg',
    notes: '',
    exercises: [],
    totalVolume: 1800,
    completedSets: 8,
    totalSets: 8,
    prCount: 1
  });

  const bridge = {
    extractLegacyData: jest.fn().mockResolvedValue(JSON.stringify({
      source: 'indexeddb',
      state: legacyState,
      snapshots: []
    }))
  };

  const res = await runLegacyWebViewMigrationIfNeeded(normalizeState, { bridge, forcePlatformAndroid: true });
  expect(res.migrated).toBe(true);
  expect(bridge.extractLegacyData).toHaveBeenCalledTimes(1);
  expect(await storage.getRawItem(LEGACY_MIGRATION_FLAG_KEY)).toBe('1');
  expect(await storage.getRawItem(LEGACY_MIGRATION_PENDING_DEFAULT_KEY)).toBeNull();
  expect((await storage.load())?.sessions?.[0]?.workoutName).toBe('Push Recuperado');
});

test('não sobrescreve dados reais mesmo se flag pendente ainda estiver ativa', async () => {
  const realV2 = createDefaultState();
  realV2.sessions.push({
    id: 'sess_v2_real',
    workoutId: 'w_legs',
    workoutName: 'Treino Novo V2',
    startedAt: '2026-12-10T10:00:00.000Z',
    finishedAt: '2026-12-10T10:50:00.000Z',
    durationSeconds: 3000,
    unit: 'kg',
    notes: '',
    exercises: [],
    totalVolume: 3200,
    completedSets: 12,
    totalSets: 12,
    prCount: 0
  });
  await storage.save(realV2);
  await storage.setRawItem(LEGACY_MIGRATION_PENDING_DEFAULT_KEY, '1');

  const bridge = { extractLegacyData: jest.fn() };
  const res = await runLegacyWebViewMigrationIfNeeded(normalizeState, { bridge, forcePlatformAndroid: true });
  expect(res.migrated).toBe(false);
  expect(res.source).toBe('skipped');
  expect(bridge.extractLegacyData).not.toHaveBeenCalled();
  expect(await storage.getRawItem(LEGACY_MIGRATION_FLAG_KEY)).toBe('1');
  expect(await storage.getRawItem(LEGACY_MIGRATION_PENDING_DEFAULT_KEY)).toBeNull();
});

test('JSON explícito sem estado (instalação limpa) grava flag definitiva e limpa pendência', async () => {
  await storage.setRawItem(LEGACY_MIGRATION_PENDING_DEFAULT_KEY, '1');
  const bridge = {
    extractLegacyData: jest.fn().mockResolvedValue(JSON.stringify({ source: 'none', state: null, snapshots: [] }))
  };
  const res = await runLegacyWebViewMigrationIfNeeded(normalizeState, { bridge, forcePlatformAndroid: true });
  expect(res.migrated).toBe(false);
  expect(res.source).toBe('none');
  expect(await storage.getRawItem(LEGACY_MIGRATION_FLAG_KEY)).toBe('1');
  expect(await storage.getRawItem(LEGACY_MIGRATION_PENDING_DEFAULT_KEY)).toBeNull();
});

test('persist em background ou onboarding preserva flag pendente, mutação real remove', async () => {
  await storage.setRawItem(LEGACY_MIGRATION_PENDING_DEFAULT_KEY, '1');

  store.persist({ render: false, reason: 'background' });
  await Promise.resolve();
  expect(await storage.getRawItem(LEGACY_MIGRATION_PENDING_DEFAULT_KEY)).toBe('1');

  store.persist({ render: true, reason: 'onboarding' });
  await Promise.resolve();
  expect(await storage.getRawItem(LEGACY_MIGRATION_PENDING_DEFAULT_KEY)).toBe('1');

  store.persist({ render: true });
  await Promise.resolve();
  expect(await storage.getRawItem(LEGACY_MIGRATION_PENDING_DEFAULT_KEY)).toBeNull();
});
